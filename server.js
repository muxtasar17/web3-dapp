const express = require('express');
const path = require('path');

const app = express();
const PORT = 3000;

// Statik fayllar uchun
app.use(express.static(path.join(__dirname, 'public')));

// ABI faylini API orqali berish
app.get('/api/abi', (req, res) => {
    try {
        const abi = require('./contracts/SimpleStorageABI.json');
        res.json(abi);
    } catch (error) {
        res.status(500).json({ error: 'ABI faylini o\'qishda xatolik: ' + error.message });
    }
});

// Kontrakt konfiguratsiyasi
app.get('/api/config', (req, res) => {
    res.json({
        // Ganache yoki Hardhat localhost kontrakt adresi
        // Kontraktni deploy qilganingizda bu adresni yangilang
        contractAddress: '0x5FbDB2315678afecb367f032d93F642f64180aa3',
        networkId: 1337,
        networkName: 'Localhost 8545'
    });
});

app.listen(PORT, () => {
    console.log(`\n🚀 Server ${PORT}-portda ishga tushdi`);
    console.log(`📡 Brauzerda oching: http://localhost:${PORT}`);
    console.log(`📄 ABI API: http://localhost:${PORT}/api/abi`);
    console.log(`⚙️  Konfiguratsiya: http://localhost:${PORT}/api/config\n`);
});
