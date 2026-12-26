CREATE DATABASE IF NOT EXISTS inventory_db;
USE inventory_db;

-- Table for Users
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    role VARCHAR(100),
    avatarUrl VARCHAR(512),
    email VARCHAR(255) UNIQUE,
    password VARCHAR(255),
    permission ENUM('ADMIN', 'COMMON') DEFAULT 'COMMON',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table for Assets
CREATE TABLE IF NOT EXISTS assets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    assetTag VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    serialNumber VARCHAR(100),
    imei VARCHAR(100),
    category VARCHAR(100),
    model VARCHAR(255),
    observations TEXT,
    department VARCHAR(100),
    assignedUser VARCHAR(255),
    assignedEmail VARCHAR(255),
    status ENUM('EM_USO', 'ESTOQUE', 'MANUTENCAO', 'BAIXADO') DEFAULT 'ESTOQUE',
    lastUpdated VARCHAR(100), -- Keeping as string to match existing logic if needed, or TIMESTAMP
    imageUrl VARCHAR(512),
    purchasePrice DECIMAL(10, 2),
    warrantyExpiration DATE,
    ram VARCHAR(100),
    storage VARCHAR(100),
    online_status BOOLEAN DEFAULT FALSE,
    toner_level INT DEFAULT 0,
    latency_avg DECIMAL(10, 2),
    latency_min DECIMAL(10, 2),
    latency_cur DECIMAL(10, 2),
    packet_loss DECIMAL(5, 2),
    last_check_at DATETIME NULL,
    last_monitor_error TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table for Activities
CREATE TABLE IF NOT EXISTS activities (
    id INT AUTO_INCREMENT PRIMARY KEY,
    description TEXT NOT NULL,
    target VARCHAR(255),
    timeAgo VARCHAR(100),
    assetId INT,
    type ENUM('assignment', 'maintenance', 'addition', 'sync', 'toner_replace', 'transfer', 'return'),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table for Comodatos
CREATE TABLE IF NOT EXISTS comodatos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    assetId INT,
    assetName VARCHAR(255),
    assetTag VARCHAR(50),
    employeeName VARCHAR(255),
    employeeDocument VARCHAR(20),
    date DATE,
    status ENUM('active', 'returned') DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Table for Transfers (Movimentações)
CREATE TABLE IF NOT EXISTS transfers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    assetId INT,
    assetName VARCHAR(255),
    assetTag VARCHAR(50),
    departureDate DATE NOT NULL,
    returnDate DATE,
    destination VARCHAR(255) NOT NULL,
    responsible VARCHAR(255) NOT NULL,
    status ENUM('ATIVO', 'CONCLUIDO', 'EM TRÂNSITO', 'DEVOLVIDO', 'PERDIDO') DEFAULT 'ATIVO',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ⚠️  SEGURANÇA: NÃO insira credenciais em texto plano aqui.
-- Para criar o usuário administrador inicial, execute o script:
--   npm --prefix backend run create-admin
-- O script lê as credenciais das variáveis de ambiente ADMIN_NAME, ADMIN_USERNAME e ADMIN_PASSWORD
-- e armazena a senha com hash bcrypt antes de inserir no banco.
