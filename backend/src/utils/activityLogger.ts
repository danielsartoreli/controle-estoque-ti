export const createActivityLog = async (executor, { description, target, assetId, type }) => {
    await executor.query(
        'INSERT INTO activities (description, target, assetId, type) VALUES (?, ?, ?, ?)',
        [description, target, assetId, type]
    );
};