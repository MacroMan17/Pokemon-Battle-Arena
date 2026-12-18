const { Dex } = require("pokemon-showdown");

const spriteURL =
    "https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-iii/firered-leafgreen";

const pokemon = Dex.species.all()
    .filter(p =>
        p.num >= 1 &&
        p.num <= 151 &&
        !p.forme
    )
    .sort((a, b) => a.num - b.num)
    .map(p => ({
        id: p.num,
        name: p.name,
        types: p.types,
        stats: p.baseStats,
        abilities: Object.values(p.abilities),
        height: p.heightm,
        weight: p.weightkg,
        sprite: `${spriteURL}/${p.num}.png`,
        backSprite: `${spriteURL}/back/${p.num}.png`,
        shinySprite: `${spriteURL}/shiny/${p.num}.png`
    }));

module.exports = pokemon;