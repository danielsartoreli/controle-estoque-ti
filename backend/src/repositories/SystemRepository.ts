import pool from '../db.js';

export class SystemRepository {
    async getRecentActivities(limit: number = 50) {
        const [rows] = await pool.query('SELECT * FROM activities ORDER BY created_at DESC LIMIT ?', [limit]);
        return rows;
    }
}
