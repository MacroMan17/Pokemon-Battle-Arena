const {
    getPokemonMoves,
    getItems,
    getNatures
} = require("./data/customization");
const express = require("express");
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
const pokemon = require("./data/pokemon");

const app = express();

app.use(cors());
app.use(express.json());

const server = http.createServer(app);

const io = new Server(server, {
    cors: {
        origin: "http://localhost:5173"
    }
});

// Home route
app.get("/", (req, res) => {
    res.json({
        message: "Pokemon Battle Arena API is running"
    });
});

// Get all 151 Pokemon
app.get("/api/pokemon", (req, res) => {
    res.json(pokemon);
});

// Get a specific Pokemon
app.get("/api/pokemon/:id", (req, res) => {
    const id = Number(req.params.id);

    const result = pokemon.find(p => p.id === id);

    if (!result) {
        return res.status(404).json({
            message: "Pokemon not found"
        });
    }

    res.json(result);
});

// Multiplayer connection
io.on("connection", (socket) => {
    console.log("Player connected:", socket.id);

    socket.on("disconnect", () => {
        console.log("Player disconnected:", socket.id);
    });
});
// Get moves for a specific Pokemon
app.get("/api/pokemon/:id/moves", (req, res) => {
    try {
        const moves = getPokemonMoves(req.params.id);

        if (!moves) {
            return res.status(404).json({
                message: "Pokemon not found"
            });
        }

        res.json(moves);

    } catch (error) {
        console.error(error);

        res.status(500).json({
            message: "Failed to retrieve moves"
        });
    }
});

// Get held items
app.get("/api/items", (req, res) => {
    res.json(getItems());
});

// Get Pokemon natures
app.get("/api/natures", (req, res) => {
    res.json(getNatures());
});

server.listen(5000, () => {
    console.log("Server running on port 5000");
    console.log(`Loaded ${pokemon.length} Pokemon`);
});