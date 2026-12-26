const MINIMUM_JWT_SECRET_LENGTH = 32;

export const getJwtSecret = () => {
    const jwtSecret = process.env.JWT_SECRET;

    if (!jwtSecret || jwtSecret.length < MINIMUM_JWT_SECRET_LENGTH) {
        throw new Error(`JWT_SECRET must be configured with at least ${MINIMUM_JWT_SECRET_LENGTH} characters.`);
    }

    return jwtSecret;
};
