require("dotenv").config(); // კითხულობს .env ფაილს
const express = require("express");
const mongoose = require("mongoose");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static("public"));

// ---------- სქემები და მოდელები ----------
const options = { versionKey: false };
const text = { type: String, required: true, trim: true };

const User = mongoose.model("User", new mongoose.Schema({
    name: text,
    age: { type: Number, required: true, min: 0 },
    city: text,
    profession: text,
}, options));

const Project = mongoose.model("Project", new mongoose.Schema({
    title: text,
    // default: undefined — რომ ცარიელი მასივი ავტომატურად არ შეიქმნას
    tech: { type: [String], required: true, default: undefined },
}, options));

const Contact = mongoose.model("Contact", new mongoose.Schema({
    email: text,
    github: text,
}, options));

// ---------- საერთო CRUD ----------
function createCrud(path, Model) {
    // მხოლოდ სქემაში აღწერილი ველები (_id-ს ვერავინ შეცვლის)
    const fields = Object.keys(Model.schema.paths).filter((f) => f !== "_id");
    const pick = (body = {}) =>
        Object.fromEntries(fields.filter((f) => body[f] !== undefined).map((f) => [f, body[f]]));

    const notFound = (res) => res.status(404).json({ message: "ჩანაწერი ვერ მოიძებნა" });

    // READ: ყველა
    app.get(path, async (req, res) => {
        res.json(await Model.find());
    });

    // READ: ერთი id-ით
    app.get(`${path}/:id`, async (req, res) => {
        const item = await Model.findById(req.params.id);
        if (!item) return notFound(res);
        res.json(item);
    });

    // CREATE
    app.post(path, async (req, res) => {
        const item = await Model.create(pick(req.body));
        res.status(201).json(item);
    });

    // UPDATE: PUT ცვლის მთლიან ჩანაწერს
    app.put(`${path}/:id`, async (req, res) => {
        const item = await Model.findById(req.params.id);
        if (!item) return notFound(res);
        item.overwrite(pick(req.body));
        await item.save(); // თუ რომელიმე ველი აკლია, ვალიდაცია შეცდომას დააბრუნებს
        res.json(item);
    });

    // UPDATE: PATCH ცვლის მხოლოდ გამოგზავნილ ველებს
    app.patch(`${path}/:id`, async (req, res) => {
        const item = await Model.findById(req.params.id);
        if (!item) return notFound(res);
        item.set(pick(req.body));
        await item.save();
        res.json(item);
    });

    // DELETE
    app.delete(`${path}/:id`, async (req, res) => {
        const deleted = await Model.findByIdAndDelete(req.params.id);
        if (!deleted) return notFound(res);
        res.json({ message: "წაიშალა", deleted });
    });
}

createCrud("/user", User);
createCrud("/projects", Project);
createCrud("/contact", Contact);

// არარსებული მისამართი
app.use((req, res) => {
    res.status(404).json({ message: "გვერდი ვერ მოიძებნა" });
});

// შეცდომების დამუშავება (ყოველთვის ბოლოში)
app.use((err, req, res, next) => {
    if (err.name === "CastError") {
        return res.status(400).json({ message: "id-ის ფორმატი არასწორია" });
    }
    if (err.name === "ValidationError") {
        return res.status(400).json({ message: "მონაცემები არასწორია", details: err.message });
    }
    if (err.type === "entity.parse.failed") {
        return res.status(400).json({ message: "JSON არასწორია" });
    }
    console.error(err);
    res.status(500).json({ message: "სერვერის შეცდომა" });
});

// ---------- ბაზასთან დაკავშირება და გაშვება ----------
async function start() {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("MongoDB დაკავშირებულია");
    app.listen(PORT, () => console.log(`სერვერი გაშვებულია: http://localhost:${PORT}`));
}

start().catch((err) => {
    console.error("ბაზასთან დაკავშირება ვერ მოხერხდა:", err.message);
    process.exit(1);
});