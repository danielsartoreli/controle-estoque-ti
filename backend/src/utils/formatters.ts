export const formatName = (name) => {
    if (!name || typeof name !== 'string') return name;
    return name
        .trim()
        .split(/\s+/)
        .map(word => {
            const lowerWord = word.toLowerCase();
            const prepositions = ['da', 'de', 'do', 'das', 'dos', 'e'];
            if (prepositions.includes(lowerWord)) return lowerWord;
            return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
        })
        .join(' ');
};
