"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const data_source_1 = require("../data-source");
const User_1 = require("../entities/User");
const router = (0, express_1.Router)();
router.post('/register', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password)
        return res.status(400).json({ error: 'missing_fields' });
    const repo = data_source_1.AppDataSource.getRepository(User_1.User);
    const existing = await repo.findOne({ where: { email } });
    if (existing)
        return res.status(400).json({ error: 'user_exists' });
    const hash = await bcryptjs_1.default.hash(password, 10);
    const user = repo.create({ email, password_hash: hash });
    await repo.save(user);
    const token = jsonwebtoken_1.default.sign({ sub: user.id }, process.env.JWT_SECRET || 'dev', { expiresIn: '7d' });
    res.json({ token });
});
router.post('/login', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password)
        return res.status(400).json({ error: 'missing_fields' });
    const repo = data_source_1.AppDataSource.getRepository(User_1.User);
    const user = await repo.findOne({ where: { email } });
    if (!user)
        return res.status(401).json({ error: 'invalid_credentials' });
    const ok = await bcryptjs_1.default.compare(password, user.password_hash);
    if (!ok)
        return res.status(401).json({ error: 'invalid_credentials' });
    const token = jsonwebtoken_1.default.sign({ sub: user.id }, process.env.JWT_SECRET || 'dev', { expiresIn: '7d' });
    res.json({ token });
});
exports.default = router;
