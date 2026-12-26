import { Request, Response } from 'express';
import { UserService } from '../services/UserService.js';

export class UserController {
    private userService: UserService;

    constructor() {
        this.userService = new UserService();
    }

    getAll = async (req: Request, res: Response) => {
        try {
            const users = await this.userService.getAllUsers();
            res.json(users);
        } catch (error: any) {
            console.error('Erro ao listar usuários:', error);
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    create = async (req: Request, res: Response) => {
        try {
            const user = await this.userService.createUser(req.body, req.user);
            res.status(201).json({ user });
        } catch (error: any) {
            if (error.message === 'MISSING_FIELDS') return res.status(400).json({ error: 'Nome e senha sao obrigatorios.' });
            if (error.message === 'INVALID_PERMISSION') return res.status(400).json({ error: 'Permissao invalida.' });
            if (error.message === 'PASSWORD_TOO_SHORT') return res.status(400).json({ error: 'A senha provisoria deve ter pelo menos 8 caracteres.' });
            if (error.message === 'DUPLICATE_USER' || error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Ja existe um usuario com este nome ou e-mail.' });
            
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    update = async (req: Request, res: Response) => {
        try {
            const user = await this.userService.updateUser(req.params.id as string, req.body, req.user);
            res.json({ user });
        } catch (error: any) {
            if (error.message === 'MISSING_NAME') return res.status(400).json({ error: 'Nome e obrigatorio.' });
            if (error.message === 'INVALID_PERMISSION') return res.status(400).json({ error: 'Permissao invalida.' });
            if (error.message === 'PASSWORD_TOO_SHORT') return res.status(400).json({ error: 'A nova senha deve ter pelo menos 8 caracteres.' });
            if (error.message === 'DUPLICATE_USER' || error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Ja existe outro usuario com este nome ou e-mail.' });
            
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    register = async (req: Request, res: Response) => {
        try {
            await this.userService.register(req.body);
            res.status(201).json({ success: true });
        } catch (error: any) {
            if (error.message === 'INVALID_NAME_FORMAT') return res.status(400).json({ error: 'Por favor, insira seu NOME e SOBRENOME reais (apenas letras).' });
            if (error.message === 'INVALID_PASSWORD_FORMAT') return res.status(400).json({ error: 'A senha deve ter pelo menos 8 caracteres, incluindo letras e números.' });
            if (error.message === 'DUPLICATE_NAME') return res.status(409).json({ error: 'Este nome ja esta cadastrado no sistema.' });
            
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    login = async (req: Request, res: Response) => {
        try {
            const result = await this.userService.login(req.body);
            res.json(result);
        } catch (error: any) {
            if (error.message === 'MISSING_CREDENTIALS') return res.status(400).json({ error: 'Email/usuario e senha sao obrigatorios.' });
            if (error.message === 'INVALID_CREDENTIALS') return res.status(401).json({ error: 'Credenciais invalidas' });
            
            res.status(500).json({ error: 'Erro interno no servidor.' });
        }
    };

    recover = async (req: Request, res: Response) => {
        return res.status(403).json({
            error: 'Recuperacao automatica desativada por seguranca. Procure um administrador do sistema.'
        });
    };

    delete = async (req: Request, res: Response) => {
        try {
            await this.userService.deleteUser(req.params.id as string, req.user);
            res.json({ success: true });
        } catch (error: any) {
            if (error.message === 'CANNOT_DELETE_SELF') {
                return res.status(400).json({ error: 'Nao e permitido excluir o proprio usuario.' });
            }
            res.status(500).json({ error: 'Erro interno no servidor ao excluir usuário.' });
        }
    };

    getAuditLogs = async (req: Request, res: Response) => {
        try {
            const logs = await this.userService.getAuditLogs();
            res.json(logs);
        } catch (error: any) {
            res.status(500).json({ error: 'Erro interno ao carregar logs de auditoria.' });
        }
    };

    logout = async (req: Request, res: Response) => {
        try {
            await this.userService.logout(req.user);
            res.json({ success: true });
        } catch (error: any) {
            res.status(500).json({ error: 'Erro interno ao registrar saída.' });
        }
    };
}
