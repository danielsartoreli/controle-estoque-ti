// @ts-nocheck
import snmp from 'net-snmp';
import net from 'net';
import { execFile } from 'child_process';
import { promisify } from 'util';
import pool from './db.js';

const execFileAsync = promisify(execFile);

const POLL_INTERVAL = 60000;
const SNMP_OPTIONS = {
  port: 161,
  retries: 1,
  timeout: 2000,
  backoff: 1.0,
  transport: 'udp4',
  trapPort: 162,
  version: snmp.Version1,
  backwardsGetNexts: true,
  idBitsSize: 32
};

const OIDS = {
  tonerLevel: '1.3.6.1.2.1.43.11.1.1.9.1.1',
  tonerCapacity: '1.3.6.1.2.1.43.11.1.1.8.1.1',
  status: '1.3.6.1.2.1.1.1.0'
};

const DEFAULT_PORTS = {
  infraestrutura: [445, 3389, 135, 80, 443],
  servicos: [443, 80, 8080, 8443, 3000],
  sistemas: [443, 80, 8080, 8443, 3000]
};

const MONITORABLE_CATEGORIES = new Set(['impressoras']);

const REQUIRED_ASSET_COLUMNS = [
  {
    name: 'latency_avg',
    definitions: {
      mysql: 'DECIMAL(10,2) NULL',
      postgres: 'NUMERIC(10,2)'
    }
  },
  {
    name: 'latency_min',
    definitions: {
      mysql: 'DECIMAL(10,2) NULL',
      postgres: 'NUMERIC(10,2)'
    }
  },
  {
    name: 'latency_cur',
    definitions: {
      mysql: 'DECIMAL(10,2) NULL',
      postgres: 'NUMERIC(10,2)'
    }
  },
  {
    name: 'packet_loss',
    definitions: {
      mysql: 'DECIMAL(5,2) NULL',
      postgres: 'NUMERIC(5,2)'
    }
  },
  {
    name: 'last_check_at',
    definitions: {
      mysql: 'DATETIME NULL',
      postgres: 'TIMESTAMP NULL'
    }
  },
  {
    name: 'last_monitor_error',
    definitions: {
      mysql: 'TEXT NULL',
      postgres: 'TEXT'
    }
  }
];

let ensureSchemaPromise = null;
let activePollPromise = null;
let monitoringInterval = null;

const normalizeText = (value = '') =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

const formatError = (error) => {
  if (!error) return 'Erro desconhecido';
  if (typeof error === 'string') return error;
  return error.message || 'Erro desconhecido';
};

const isDuplicateColumnError = (error) =>
  error?.code === 'ER_DUP_FIELDNAME' || error?.code === '42701';

const getColumnDefinition = (column) =>
  column.definitions[pool.dialect] || column.definitions.mysql;

async function ensureMonitoringSchema() {
  if (!ensureSchemaPromise) {
    ensureSchemaPromise = (async () => {
      const existingAssetColumns = new Set(await pool.getTableColumns('assets'));

      for (const column of REQUIRED_ASSET_COLUMNS) {
        if (!existingAssetColumns.has(column.name)) {
          try {
            await pool.query(`ALTER TABLE assets ADD COLUMN ${column.name} ${getColumnDefinition(column)}`);
          } catch (error) {
            if (!isDuplicateColumnError(error)) {
              throw error;
            }
          }
        }
      }
    })().catch(error => {
      ensureSchemaPromise = null;
      throw error;
    });
  }

  return ensureSchemaPromise;
}

function parseMonitorTarget(value) {
  const raw = (value || '').trim();
  if (!raw) return null;

  let protocol = null;
  let authority = raw;

  if (/^[a-z]+:\/\//i.test(raw)) {
    try {
      const url = new URL(raw);
      protocol = url.protocol.replace(':', '').toLowerCase();
      authority = url.host;
    } catch (error) {
      authority = raw.replace(/^[a-z]+:\/\//i, '').split('/')[0];
    }
  } else {
    authority = raw.split('/')[0];
  }

  if (!authority) return null;

  const hostPortMatch = authority.match(/^([^:]+):(\d+)$/);
  if (hostPortMatch) {
    return {
      host: hostPortMatch[1],
      explicitPort: Number(hostPortMatch[2]),
      protocol,
      raw
    };
  }

  return {
    host: authority,
    explicitPort: null,
    protocol,
    raw
  };
}

function getPortsForAsset(asset, target) {
  if (target?.explicitPort) {
    return [target.explicitPort];
  }

  const category = normalizeText(asset.category);
  if (category === 'links') {
    return [];
  }

  if (category === 'servicos') {
    if (target?.protocol === 'https') return [443];
    if (target?.protocol === 'http') return [80];
    return DEFAULT_PORTS.servicos;
  }

  if (category === 'sistemas') {
    if (target?.protocol === 'https') return [443];
    if (target?.protocol === 'http') return [80];
    return DEFAULT_PORTS.sistemas;
  }

  return DEFAULT_PORTS.infraestrutura;
}

function getPingArgs(target) {
  if (process.platform === 'win32') {
    return ['-n', '4', '-w', '5000', target];
  }

  return ['-c', '4', '-w', '5', target];
}

function parsePingOutput(output) {
  if (!output) {
    return null;
  }

  const packetLossMatch =
    output.match(/(\d+)%\s*(?:packet )?loss/i) ||
    output.match(/\((\d+)% loss\)/i);

  const packetLoss = packetLossMatch ? Number(packetLossMatch[1]) : null;

  const unixTimingMatch = output.match(
    /(?:round-trip|rtt) min\/avg\/max(?:\/[a-z]+)? = ([\d.]+)\/([\d.]+)\/([\d.]+)/i
  );
  const windowsTimingMatch = output.match(
    /Minimum = (\d+)ms,\s*Maximum = (\d+)ms,\s*Average = (\d+)ms/i
  );

  let min = null;
  let avg = null;
  let max = null;
  let cur = null;

  if (unixTimingMatch) {
    min = Number(unixTimingMatch[1]);
    avg = Number(unixTimingMatch[2]);
    max = Number(unixTimingMatch[3]);
    cur = avg;
  } else if (windowsTimingMatch) {
    min = Number(windowsTimingMatch[1]);
    max = Number(windowsTimingMatch[2]);
    avg = Number(windowsTimingMatch[3]);
    cur = avg;
  }

  return {
    online: packetLoss !== null ? packetLoss < 100 : /ttl=/i.test(output),
    packetLoss,
    min,
    avg,
    max,
    cur
  };
}

async function checkPing(target) {
  const safeTarget = String(target || '').trim();
  if (!safeTarget || safeTarget.startsWith('-') || !/^(?=.{1,253}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)*[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?$/.test(safeTarget)) {
    return {
      online: false,
      packetLoss: 100,
      min: null,
      avg: null,
      max: null,
      cur: null,
      error: 'Alvo de rede inválido.'
    };
  }
  try {
    const { stdout } = await execFileAsync('ping', getPingArgs(safeTarget));
    const parsed = parsePingOutput(stdout);

    if (parsed) {
      return parsed;
    }
  } catch (error) {
    const parsed = parsePingOutput(error.stdout || '');
    if (parsed) {
      return parsed;
    }

    return {
      online: false,
      packetLoss: 100,
      min: null,
      avg: null,
      max: null,
      cur: null,
      error: formatError(error)
    };
  }

  return {
    online: false,
    packetLoss: 100,
    min: null,
    avg: null,
    max: null,
    cur: null,
    error: 'Nao foi possivel interpretar o resultado do ping.'
  };
}

async function checkTCPPort(host, port) {
  return new Promise(resolve => {
    const socket = new net.Socket();
    socket.setTimeout(2500);

    const finish = (result) => {
      socket.destroy();
      resolve(result);
    };

    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false));
    socket.once('error', () => finish(false));

    socket.connect(port, host);
  });
}

async function checkAnyTCPPort(host, ports) {
  for (const port of ports) {
    if (await checkTCPPort(host, port)) {
      return { online: true, port };
    }
  }

  return { online: false, port: null };
}

async function getPrinterSnmpMetrics(host) {
  return new Promise((resolve, reject) => {
    const session = snmp.createSession(host, 'public', SNMP_OPTIONS);

    session.get([OIDS.status, OIDS.tonerLevel, OIDS.tonerCapacity], (error, varbinds) => {
      if (error) {
        session.close();
        reject(error);
        return;
      }

      if (varbinds.some(varbind => snmp.isVarbindError(varbind))) {
        const firstError = varbinds.find(varbind => snmp.isVarbindError(varbind));
        session.close();
        reject(new Error(snmp.varbindError(firstError)));
        return;
      }

      let tonerLevel = null;
      const current = Number(varbinds[1]?.value);
      const max = Number(varbinds[2]?.value);

      if (Number.isFinite(current) && Number.isFinite(max) && max > 0) {
        tonerLevel = Math.round((current / max) * 100);
      }

      session.close();
      resolve({ tonerLevel });
    });
  });
}

async function insertTonerReplacementActivity(item, tonerLevel) {
  if (
    normalizeText(item.category) !== 'impressoras' ||
    tonerLevel === null ||
    item.toner_level === null ||
    item.toner_level === undefined ||
    tonerLevel <= item.toner_level + 20
  ) {
    return;
  }

  const description = `Toner substituido de ${item.toner_level}% para ${tonerLevel}%`;

  await pool.query(
    'INSERT INTO activities (description, target, assetId, type) VALUES (?, ?, ?, ?)',
    [description, item.name, item.id, 'toner_replace']
  );
}

async function saveMonitoringState(item, state) {
  await pool.query(
    `
      UPDATE assets
      SET
        online_status = ?,
        toner_level = COALESCE(?, toner_level),
        latency_avg = ?,
        latency_min = ?,
        latency_cur = ?,
        packet_loss = ?,
        last_check_at = ?,
        last_monitor_error = ?
      WHERE id = ?
    `,
    [
      state.onlineStatus,
      state.tonerLevel,
      state.latencyAvg,
      state.latencyMin,
      state.latencyCur,
      state.packetLoss,
      state.checkedAt,
      state.lastError,
      item.id
    ]
  );
}

async function pollPrinter(item, target, checkedAt) {
  let onlineStatus = false;
  let tonerLevel = null;
  let lastError = null;
  let latencyMin = null;
  let latencyAvg = null;
  let latencyCur = null;
  let packetLoss = null;

  try {
    const snmpMetrics = await getPrinterSnmpMetrics(target.host);
    onlineStatus = true;
    tonerLevel = snmpMetrics.tonerLevel;
    console.log(`[Monitoring SNMP] ${target.host} ONLINE (${item.name})`);
  } catch (snmpError) {
    const pingResult = await checkPing(target.host);
    onlineStatus = pingResult.online;
    latencyMin = pingResult.min;
    latencyAvg = pingResult.avg;
    latencyCur = pingResult.cur;
    packetLoss = pingResult.packetLoss;

    if (pingResult.online) {
      lastError = `SNMP indisponivel: ${formatError(snmpError)}`;
      console.log(`[Monitoring Ping Fallback] ${target.host} ONLINE (${item.name})`);
    } else {
      lastError = `SNMP indisponivel: ${formatError(snmpError)}`;
      console.log(`[Monitoring] ${target.host} OFFLINE (${item.name})`);
    }
  }

  await insertTonerReplacementActivity(item, tonerLevel);
  await saveMonitoringState(item, {
    onlineStatus,
    tonerLevel,
    latencyAvg,
    latencyMin,
    latencyCur,
    packetLoss,
    checkedAt,
    lastError
  });

  return {
    id: item.id,
    category: item.category,
    online: onlineStatus,
    lastError
  };
}

async function pollInfraAsset(item, target, checkedAt) {
  const ports = getPortsForAsset(item, target);
  const tcpResult = await checkAnyTCPPort(target.host, ports);
  let onlineStatus = tcpResult.online;
  let lastError = null;
  let latencyMin = null;
  let latencyAvg = null;
  let latencyCur = null;
  let packetLoss = null;

  if (!tcpResult.online) {
    const pingResult = await checkPing(target.host);
    latencyMin = pingResult.min;
    latencyAvg = pingResult.avg;
    latencyCur = pingResult.cur;
    packetLoss = pingResult.packetLoss;

    if (normalizeText(item.category) === 'servicos') {
      onlineStatus = false;
      if (pingResult.online) {
        lastError = `Host responde ping, mas nenhuma porta de servico esta acessivel (${ports.join(', ')})`;
      } else {
        lastError = pingResult.error || `Nenhuma porta de servico respondeu (${ports.join(', ')})`;
      }
    } else {
      onlineStatus = pingResult.online;
      if (pingResult.online) {
        lastError = `Host acessivel por ping, mas portas padrao nao responderam (${ports.join(', ')})`;
      } else {
        lastError = pingResult.error || `Nenhuma porta padrao respondeu (${ports.join(', ')})`;
      }
    }
  }

  if (tcpResult.online) {
    console.log(`[Monitoring TCP] ${target.host}:${tcpResult.port} ONLINE (${item.name})`);
  } else {
    console.log(`[Monitoring TCP] ${target.host} ${onlineStatus ? 'DEGRADED' : 'OFFLINE'} (${item.name})`);
  }

  await saveMonitoringState(item, {
    onlineStatus,
    tonerLevel: null,
    latencyAvg,
    latencyMin,
    latencyCur,
    packetLoss,
    checkedAt,
    lastError
  });

  return {
    id: item.id,
    category: item.category,
    online: onlineStatus,
    lastError
  };
}

async function pollLinkAsset(item, target, checkedAt) {
  const pingResult = await checkPing(target.host);
  const onlineStatus = pingResult.online;
  let lastError = null;

  if (!onlineStatus) {
    lastError = pingResult.error || 'Link sem resposta ao ping.';
    console.log(`[Monitoring Link] ${target.host} OFFLINE (${item.name})`);
  } else if (typeof pingResult.packetLoss === 'number' && pingResult.packetLoss > 0) {
    lastError = `Perda de pacotes detectada: ${pingResult.packetLoss}%`;
    console.log(`[Monitoring Link] ${target.host} ONLINE WITH LOSS (${item.name})`);
  } else {
    console.log(`[Monitoring Link] ${target.host} ONLINE (${item.name})`);
  }

  await saveMonitoringState(item, {
    onlineStatus,
    tonerLevel: null,
    latencyAvg: pingResult.avg,
    latencyMin: pingResult.min,
    latencyCur: pingResult.cur,
    packetLoss: pingResult.packetLoss,
    checkedAt,
    lastError
  });

  return {
    id: item.id,
    category: item.category,
    online: onlineStatus,
    lastError
  };
}

async function pollSingleAsset(item) {
  const checkedAt = new Date();
  const target = parseMonitorTarget(item.assetTag);

  if (!target?.host) {
    const lastError = 'Sem IP ou host configurado para monitoramento.';
    await saveMonitoringState(item, {
      onlineStatus: false,
      tonerLevel: null,
      latencyAvg: null,
      latencyMin: null,
      latencyCur: null,
      packetLoss: null,
      checkedAt,
      lastError
    });

    return {
      id: item.id,
      category: item.category,
      online: false,
      lastError
    };
  }

  const category = normalizeText(item.category);

  if (category === 'impressoras') {
    return pollPrinter(item, target, checkedAt);
  }

  const lastError = 'Categoria sem estrategia de monitoramento definida.';
  await saveMonitoringState(item, {
    onlineStatus: false,
    tonerLevel: null,
    latencyAvg: null,
    latencyMin: null,
    latencyCur: null,
    packetLoss: null,
    checkedAt,
    lastError
  });

  return {
    id: item.id,
    category: item.category,
    online: false,
    lastError
  };
}

async function runMonitoringPoll() {
  await ensureMonitoringSchema();

  const startedAt = new Date();
  const [items] = await pool.query(`
    SELECT
      id,
      assetTag,
      category,
      name,
      toner_level
    FROM assets
    WHERE category = 'Impressoras'
      AND status = 'EM_USO'
  `);

  const results = await Promise.allSettled(items.map(item => pollSingleAsset(item)));
  const summary = {
    startedAt: startedAt.toISOString(),
    finishedAt: new Date().toISOString(),
    total: items.length,
    online: 0,
    offline: 0,
    warnings: 0,
    failures: 0
  };

  for (const result of results) {
    if (result.status === 'fulfilled') {
      if (result.value.online) {
        summary.online++;
      } else {
        summary.offline++;
      }

      if (result.value.lastError) {
        summary.warnings++;
      }
      continue;
    }

    summary.failures++;
    summary.offline++;
    console.error('[Monitoring Item Error]:', formatError(result.reason));
  }

  return summary;
}

export async function pollPrinters() {
  if (!activePollPromise) {
    activePollPromise = runMonitoringPoll().finally(() => {
      activePollPromise = null;
    });
  }

  return activePollPromise;
}

export function startMonitoring() {
  if (monitoringInterval) {
    return;
  }

  console.log('[Monitoring] Starting printer polling service (SNMP + Ping fallback)...');

  void pollPrinters().catch(error => {
    console.error('[Monitoring Startup Error]:', formatError(error));
  });

  monitoringInterval = setInterval(() => {
    void pollPrinters().catch(error => {
      console.error('[Monitoring Interval Error]:', formatError(error));
    });
  }, POLL_INTERVAL);
}

