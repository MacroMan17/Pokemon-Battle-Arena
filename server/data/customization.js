const { Dex } = require("pokemon-showdown");

// Get learnable moves for a Pokemon
function getPokemonMoves(id) {
    const species = Dex.species.all().find(
        p => p.num === Number(id) && !p.forme
    );

    if (!species || species.num < 1 || species.num > 151) {
        return null;
    }

    const learnsets = Dex.species.getFullLearnset(species.id);
    const moveIds = new Set();

    for (const entry of learnsets) {
        for (const moveId of Object.keys(entry.learnset || {})) {
            moveIds.add(moveId);
        }
    }

    const moves = [...moveIds]
        .map(moveId => Dex.moves.get(moveId))
        .filter(move => move.exists)
        .map(move => ({
            id: move.id,
            name: move.name,
            type: move.type,
            category: move.category,
            power: move.basePower,
            accuracy: move.accuracy,
            pp: move.pp,
            priority: move.priority,
            description: move.desc || move.shortDesc || ""
        }))
        .sort((a, b) => a.name.localeCompare(b.name));

    return moves;
}

// Get available held items
function getItems() {
    return Dex.items.all()
        .filter(item =>
            item.exists &&
            !item.isNonstandard &&
            !item.isPokeball
        )
        .map(item => ({
            id: item.id,
            name: item.name,
            description: item.desc || item.shortDesc || ""
        }))
        .sort((a, b) => a.name.localeCompare(b.name));
}

// Get all 25 Pokemon natures
function getNatures() {
    return Dex.natures.all().map(nature => ({
        id: nature.id,
        name: nature.name,
        increases: nature.plus || null,
        decreases: nature.minus || null
    }));
}

module.exports = {
    getPokemonMoves,
    getItems,
    getNatures
};