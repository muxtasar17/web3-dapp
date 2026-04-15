/**
 * ═══════════════════════════════════════════════════════
 *  Web3.js DApp — Smart Kontrakt Boshqaruvi
 *  Barcha funksiyalar: connect, view, send, error handling
 *  + Demo rejim (MetaMask o'rnatilmagan bo'lsa ishlaydi)
 * ═══════════════════════════════════════════════════════
 */

// ─────────── Global O'zgaruvchilar ───────────
let web3 = null;
let contract = null;
let userAccount = null;
let contractABI = null;
let contractAddress = null;
let isConnected = false;
let isDemoMode = false;

// Demo rejim uchun simulyatsiya ma'lumotlari
const DEMO_DATA = {
    account: '0x742d35Cc6634C0532925a3b844Bc9e7595f2bD68',
    balance: '99.8547',
    chainId: 1337,
    storedValue: 0,
    ownerName: 'Default',
    txCount: 0
};

// Gas sozlamalari presetlari
const GAS_PRESETS = {
    slow:     { gasLimit: 200000, gasPrice: 10 },
    standard: { gasLimit: 300000, gasPrice: 20 },
    fast:     { gasLimit: 500000, gasPrice: 50 }
};

// ─────────── ABI va Konfiguratsiya Yuklash ───────────

/**
 * Smart kontrakt ABI faylini va konfiguratsiyani yuklash
 * Xatolik bo'lsa foydalanuvchiga xabar beriladi
 */
async function loadContractConfig() {
    try {
        logToConsole('📥 ABI fayli yuklanmoqda...', 'info');
        
        // ABI faylini yuklash
        const abiResponse = await fetch('/api/abi');
        if (!abiResponse.ok) {
            throw new Error(`ABI yuklash xatosi: HTTP ${abiResponse.status}`);
        }
        contractABI = await abiResponse.json();
        logToConsole(`✅ ABI muvaffaqiyatli yuklandi (${contractABI.length} ta element)`, 'success');

        // Konfiguratsiyani yuklash
        const configResponse = await fetch('/api/config');
        if (!configResponse.ok) {
            throw new Error(`Konfiguratsiya yuklash xatosi: HTTP ${configResponse.status}`);
        }
        const config = await configResponse.json();
        contractAddress = config.contractAddress;
        
        document.getElementById('contractAddr').textContent = 
            contractAddress.slice(0, 8) + '...' + contractAddress.slice(-6);
        
        logToConsole(`📄 Kontrakt adresi: ${contractAddress}`, 'info');
        logToConsole(`🌐 Tarmoq: ${config.networkName} (ID: ${config.networkId})`, 'info');

        // Kontrakt metodlarni konsolga chiqarish
        const methods = contractABI
            .filter(item => item.type === 'function')
            .map(item => item.name);
        logToConsole(`📜 Mavjud metodlar: ${methods.join(', ')}`, 'info');

        return true;
    } catch (error) {
        handleError('ABI/Konfiguratsiya yuklash', error);
        return false;
    }
}


// ─────────── MetaMask Ulanish ───────────

/**
 * MetaMask hamyonini ulash
 * Agar MetaMask yo'q bo'lsa — Demo rejimga o'tadi
 */
async function connectWallet() {
    try {
        // MetaMask tekshirish
        if (typeof window.ethereum === 'undefined') {
            logToConsole('⚠️ MetaMask topilmadi! Demo rejimga o\'tilmoqda...', 'warning');
            showToast('MetaMask topilmadi — Demo rejim ishga tushdi', 'warning');
            await connectDemo();
            return;
        }

        logToConsole('🦊 MetaMask ga ulanmoqda...', 'info');
        showToast('MetaMask ga ulanmoqda...', 'info');

        // Hisobni so'rash (foydalanuvchiga popup chiqadi)
        const accounts = await window.ethereum.request({ 
            method: 'eth_requestAccounts' 
        });

        if (!accounts || accounts.length === 0) {
            throw new Error('MetaMask dan hisob olinmadi. Iltimos, qayta urinib ko\'ring.');
        }

        userAccount = accounts[0];
        logToConsole(`✅ Hisob ulandi: ${userAccount}`, 'success');

        // Web3 obyektini yaratish (Localhost provayderga ulash)
        web3 = new Web3(window.ethereum);
        logToConsole('🔗 Web3.js Localhost provayderga ulandi', 'success');

        // ABI va konfiguratsiyani yuklash
        const configLoaded = await loadContractConfig();
        if (!configLoaded) {
            throw new Error('Kontrakt konfiguratsiyasi yuklanmadi');
        }

        // Kontrakt obyektini yaratish
        contract = new web3.eth.Contract(contractABI, contractAddress);
        logToConsole('📋 Kontrakt obyekti muvaffaqiyatli yaratildi!', 'success');

        // Tarmoq ma'lumotlari
        const chainId = await web3.eth.getChainId();
        const balance = await web3.eth.getBalance(userAccount);
        const balanceETH = web3.utils.fromWei(balance, 'ether');

        // UI yangilash
        updateConnectionUI(true, userAccount, balanceETH, chainId);
        enableButtons(true);

        logToConsole(`💰 Balans: ${parseFloat(balanceETH).toFixed(4)} ETH`, 'success');
        logToConsole(`⛓️ Chain ID: ${chainId}`, 'info');
        showToast('MetaMask muvaffaqiyatli ulandi!', 'success');

        // MetaMask hodisalarini tinglash
        setupMetaMaskListeners();

    } catch (error) {
        handleError('MetaMask ulanish', error);
    }
}


// ─────────── DEMO REJIM ───────────

/**
 * Demo rejimda ulanish — MetaMask siz ishlaydi
 * Haqiqiy blockchain emas, simulyatsiya
 */
async function connectDemo() {
    isDemoMode = true;
    
    logToConsole('🎮 ═══ DEMO REJIM ishga tushdi ═══', 'warning');
    logToConsole('📌 Bu rejimda haqiqiy blockchain bilan aloqa yo\'q', 'default');
    logToConsole('📌 Barcha funksiyalar simulyatsiya qilinadi', 'default');

    // Simulyatsiya kechikishi
    await demoDelay(800);

    userAccount = DEMO_DATA.account;
    logToConsole(`✅ Demo hisob: ${userAccount}`, 'success');

    // ABI va konfiguratsiyani yuklash (real serverdan)
    const configLoaded = await loadContractConfig();
    if (!configLoaded) {
        logToConsole('⚠️ Server ishlamayapti, ichki ABI ishlatilmoqda', 'warning');
    }

    // Demo kontrakt obyekti
    contract = createDemoContract();
    logToConsole('📋 Demo kontrakt obyekti yaratildi', 'success');

    // UI yangilash
    updateConnectionUI(true, userAccount, DEMO_DATA.balance, DEMO_DATA.chainId, true);
    enableButtons(true);

    logToConsole(`💰 Demo balans: ${DEMO_DATA.balance} ETH`, 'success');
    logToConsole(`⛓️ Chain ID: ${DEMO_DATA.chainId} (Localhost)`, 'info');
    logToConsole('✅ Demo rejim tayyor! Barcha tugmalarni sinab ko\'ring', 'success');
    showToast('Demo rejim tayyor!', 'success');
}

/**
 * Demo kontrakt obyektini yaratish
 * Haqiqiy kontraktni simulyatsiya qiladi
 */
function createDemoContract() {
    return {
        methods: {
            getValue: () => ({
                call: async () => {
                    await demoDelay(500);
                    return DEMO_DATA.storedValue;
                }
            }),
            getOwnerName: () => ({
                call: async () => {
                    await demoDelay(500);
                    return DEMO_DATA.ownerName;
                }
            }),
            getContractInfo: () => ({
                call: async () => {
                    await demoDelay(600);
                    return [DEMO_DATA.storedValue, DEMO_DATA.ownerName];
                }
            }),
            setValue: (newValue) => ({
                send: async (options) => {
                    await demoDelay(2000); // Tranzaksiya vaqti
                    DEMO_DATA.storedValue = parseInt(newValue);
                    DEMO_DATA.txCount++;
                    DEMO_DATA.balance = (parseFloat(DEMO_DATA.balance) - 0.0021).toFixed(4);
                    return generateDemoReceipt(options);
                }
            }),
            setOwnerName: (newName) => ({
                send: async (options) => {
                    await demoDelay(2000);
                    DEMO_DATA.ownerName = newName;
                    DEMO_DATA.txCount++;
                    DEMO_DATA.balance = (parseFloat(DEMO_DATA.balance) - 0.0035).toFixed(4);
                    return generateDemoReceipt(options);
                }
            })
        }
    };
}

/**
 * Demo tranzaksiya receipt yaratish
 */
function generateDemoReceipt(options) {
    const txHash = '0x' + Array.from({length: 64}, () => 
        Math.floor(Math.random() * 16).toString(16)).join('');
    const blockNum = 100 + DEMO_DATA.txCount;
    const gasUsed = Math.floor(Math.random() * 30000) + 25000;

    return {
        transactionHash: txHash,
        blockNumber: blockNum,
        gasUsed: gasUsed,
        from: DEMO_DATA.account,
        to: contractAddress || '0x5FbDB2315678afecb367f032d93F642f64180aa3',
        status: true
    };
}

/**
 * Simulyatsiya kechikishi
 */
function demoDelay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}


// ─────────── View Funksiyalar (O'qish) ───────────

/**
 * getValue() — kontraktdagi saqlangan qiymatni o'qish
 * Bu view funksiya, gas sarflanmaydi
 */
async function callGetValue() {
    try {
        checkConnection();
        logToConsole('📊 getValue() chaqirilmoqda...', 'info');
        
        const result = await contract.methods.getValue().call();
        const value = result.toString();
        
        logToConsole(`✅ getValue() natijasi: ${value}`, 'success');
        showResult(`Saqlangan qiymat: ${value}`);
        
        // Konsolga ham chiqarish (topshiriq talabi)
        console.log('getValue() natijasi:', value);
        
    } catch (error) {
        handleError('getValue() chaqirish', error);
    }
}

/**
 * getOwnerName() — kontrakt egasining nomini o'qish
 */
async function callGetOwnerName() {
    try {
        checkConnection();
        logToConsole('👤 getOwnerName() chaqirilmoqda...', 'info');
        
        const result = await contract.methods.getOwnerName().call();
        
        logToConsole(`✅ getOwnerName() natijasi: "${result}"`, 'success');
        showResult(`Egasi nomi: ${result}`);
        
        console.log('getOwnerName() natijasi:', result);
        
    } catch (error) {
        handleError('getOwnerName() chaqirish', error);
    }
}

/**
 * getContractInfo() — barcha kontrakt ma'lumotlarini o'qish
 */
async function callGetContractInfo() {
    try {
        checkConnection();
        logToConsole('ℹ️ getContractInfo() chaqirilmoqda...', 'info');
        
        const result = await contract.methods.getContractInfo().call();
        const value = result[0].toString();
        const name = result[1];
        
        logToConsole(`✅ getContractInfo() natijasi:`, 'success');
        logToConsole(`   📊 Qiymat: ${value}`, 'default');
        logToConsole(`   👤 Ism: "${name}"`, 'default');
        showResult(`Qiymat: ${value} | Ism: ${name}`);
        
        console.log('getContractInfo() natijasi:', { value, name });
        
    } catch (error) {
        handleError('getContractInfo() chaqirish', error);
    }
}


// ─────────── Send Tranzaksiyalar (Yozish) ───────────

/**
 * setValue() — kontraktga yangi qiymat yozish
 * Send metodi orqali tranzaksiya yuboriladi
 * Gas limit va gas price sozlanadi
 */
async function sendSetValue() {
    try {
        checkConnection();
        
        const input = document.getElementById('inputSetValue');
        const newValue = input.value.trim();
        
        if (!newValue || isNaN(newValue)) {
            throw new Error('Iltimos, to\'g\'ri son qiymatini kiriting!');
        }

        const gasLimit = parseInt(document.getElementById('gasLimit').value);
        const gasPrice = document.getElementById('gasPrice').value;
        
        // Parametrlarni tekshirish
        validateGasParams(gasLimit, gasPrice);

        logToConsole(`📤 setValue(${newValue}) tranzaksiya yuborilmoqda...`, 'warning');
        logToConsole(`⛽ Gas Limit: ${gasLimit} | Gas Price: ${gasPrice} Gwei`, 'info');
        
        if (isDemoMode) {
            showToast('Demo: tranzaksiya simulyatsiya qilinmoqda...', 'warning');
        } else {
            showToast('Tranzaksiya MetaMask da tasdiqlanmoqda...', 'warning');
        }
        
        setButtonLoading('btnSetValue', true);

        // Send metodi bilan tranzaksiya yuborish
        const receipt = await contract.methods.setValue(newValue).send({
            from: userAccount,
            gas: gasLimit.toString(),
            gasPrice: isDemoMode ? '20000000000' : web3.utils.toWei(gasPrice, 'gwei')
        });

        logToConsole(`✅ setValue() tranzaksiya muvaffaqiyatli!`, 'success');
        logToConsole(`   🔗 TX Hash: ${receipt.transactionHash}`, 'default');
        logToConsole(`   ⛽ Gas ishlatildi: ${receipt.gasUsed.toString()}`, 'default');
        logToConsole(`   📦 Blok: #${receipt.blockNumber.toString()}`, 'default');
        
        showToast('Tranzaksiya muvaffaqiyatli bajarildi!', 'success');
        
        console.log('setValue() tranzaksiya receipt:', receipt);
        
        // Balansni yangilash
        if (isDemoMode) {
            updateDemoBalance();
        } else {
            await refreshBalance();
        }
        input.value = '';

    } catch (error) {
        handleError('setValue() tranzaksiya', error);
    } finally {
        setButtonLoading('btnSetValue', false);
    }
}

/**
 * setOwnerName() — kontrakt egasi nomini o'zgartirish
 */
async function sendSetOwnerName() {
    try {
        checkConnection();
        
        const input = document.getElementById('inputSetName');
        const newName = input.value.trim();
        
        if (!newName) {
            throw new Error('Iltimos, yangi nomni kiriting!');
        }

        const gasLimit = parseInt(document.getElementById('gasLimit').value);
        const gasPrice = document.getElementById('gasPrice').value;
        
        validateGasParams(gasLimit, gasPrice);

        logToConsole(`📤 setOwnerName("${newName}") tranzaksiya yuborilmoqda...`, 'warning');
        logToConsole(`⛽ Gas Limit: ${gasLimit} | Gas Price: ${gasPrice} Gwei`, 'info');
        
        if (isDemoMode) {
            showToast('Demo: tranzaksiya simulyatsiya qilinmoqda...', 'warning');
        } else {
            showToast('Tranzaksiya MetaMask da tasdiqlanmoqda...', 'warning');
        }
        
        setButtonLoading('btnSetName', true);

        const receipt = await contract.methods.setOwnerName(newName).send({
            from: userAccount,
            gas: gasLimit.toString(),
            gasPrice: isDemoMode ? '20000000000' : web3.utils.toWei(gasPrice, 'gwei')
        });

        logToConsole(`✅ setOwnerName() tranzaksiya muvaffaqiyatli!`, 'success');
        logToConsole(`   🔗 TX Hash: ${receipt.transactionHash}`, 'default');
        logToConsole(`   ⛽ Gas ishlatildi: ${receipt.gasUsed.toString()}`, 'default');
        logToConsole(`   📦 Blok: #${receipt.blockNumber.toString()}`, 'default');
        
        showToast('Tranzaksiya muvaffaqiyatli bajarildi!', 'success');
        
        console.log('setOwnerName() tranzaksiya receipt:', receipt);
        
        if (isDemoMode) {
            updateDemoBalance();
        } else {
            await refreshBalance();
        }
        input.value = '';

    } catch (error) {
        handleError('setOwnerName() tranzaksiya', error);
    } finally {
        setButtonLoading('btnSetName', false);
    }
}


// ─────────── Gas Sozlamalari ───────────

/**
 * Gas preset tanlash (Sekin / O'rtacha / Tez)
 */
function setGasPreset(preset) {
    const config = GAS_PRESETS[preset];
    if (!config) return;

    document.getElementById('gasLimit').value = config.gasLimit;
    document.getElementById('gasPrice').value = config.gasPrice;
    
    // Aktiv tugmani yangilash
    document.querySelectorAll('.gas-preset-btn').forEach(btn => btn.classList.remove('active'));
    event.target.classList.add('active');
    
    updateEstimatedCost();
    logToConsole(`⛽ Gas preset: "${preset}" tanlandi (Limit: ${config.gasLimit}, Price: ${config.gasPrice} Gwei)`, 'info');
}

/**
 * Gas parametrlarini tekshirish
 */
function validateGasParams(gasLimit, gasPrice) {
    if (!gasLimit || gasLimit < 21000) {
        throw new Error(`Gas Limit juda past: ${gasLimit}. Minimum 21000 bo'lishi kerak.`);
    }
    if (gasLimit > 30000000) {
        throw new Error(`Gas Limit juda yuqori: ${gasLimit}. Maximum 30,000,000.`);
    }
    if (!gasPrice || gasPrice <= 0) {
        throw new Error(`Gas Price noto'g'ri: ${gasPrice}. Musbat son bo'lishi kerak.`);
    }
    if (gasPrice > 500) {
        throw new Error(`Gas Price juda yuqori: ${gasPrice} Gwei. 500 dan oshmasin.`);
    }
}

/**
 * Taxminiy narxni hisoblash
 */
function updateEstimatedCost() {
    const gasLimit = parseInt(document.getElementById('gasLimit').value) || 0;
    const gasPrice = parseInt(document.getElementById('gasPrice').value) || 0;
    const costWei = gasLimit * gasPrice * 1e9;
    const costETH = costWei / 1e18;
    document.getElementById('estimatedCost').textContent = `${costETH.toFixed(6)} ETH`;
}


// ─────────── Xatoliklarni Boshqarish (Error Handling) ───────────

/**
 * Markazlashtirilgan xatoliklarni boshqarish mexanizmi
 * Turli xatolik turlarini aniqlaydi va foydalanuvchiga tushunarli xabar beradi
 */
function handleError(context, error) {
    let userMessage = '';
    let logType = 'error';

    // MetaMask foydalanuvchi rad etganda
    if (error.code === 4001 || error.message?.includes('User denied')) {
        userMessage = 'Foydalanuvchi tranzaksiyani bekor qildi.';
        logType = 'warning';
    }
    // MetaMask o'rnatilmagan
    else if (error.message?.includes('MetaMask') && error.message?.includes('o\'rnatilmagan')) {
        userMessage = error.message;
    }
    // Tarmoq xatosi
    else if (error.message?.includes('network') || error.message?.includes('connect')) {
        userMessage = 'Tarmoq xatosi! Localhost (Ganache/Hardhat) ishga tushganligini tekshiring.';
    }
    // Gas yetarli emas
    else if (error.message?.includes('gas') || error.message?.includes('intrinsic')) {
        userMessage = 'Gas yetarli emas! Gas Limit ni oshirib ko\'ring.';
    }
    // Balans yetarli emas
    else if (error.message?.includes('insufficient funds') || error.message?.includes('balance')) {
        userMessage = 'Hisobda yetarli ETH mavjud emas! Ganache/Hardhat dan ETH oling.';
    }
    // Kontrakt xatosi (revert)
    else if (error.message?.includes('revert') || error.message?.includes('execution reverted')) {
        userMessage = 'Kontrakt tranzaksiyani rad etdi (revert). Kiritilgan ma\'lumotlarni tekshiring.';
    }
    // Nonce xatosi
    else if (error.message?.includes('nonce')) {
        userMessage = 'Nonce xatosi! MetaMask da "Reset Account" qiling.';
    }
    // Umumiy xatolik
    else {
        userMessage = error.message || 'Noma\'lum xatolik yuz berdi.';
    }

    // Konsolga batafsil chiqarish
    logToConsole(`❌ [${context}] ${userMessage}`, logType);
    console.error(`[${context}]`, error);

    // Toast notification
    showToast(userMessage, logType === 'warning' ? 'warning' : 'error');
}

/**
 * Ulanish holatini tekshirish
 */
function checkConnection() {
    if (!isConnected || !contract || !userAccount) {
        throw new Error('Avval hamyonni ulang! "Connect Wallet" tugmasini bosing.');
    }
}


// ─────────── MetaMask Hodisalari ───────────

/**
 * MetaMask dagi o'zgarishlarni tinglash
 */
function setupMetaMaskListeners() {
    // Hisob o'zgarganda
    window.ethereum.on('accountsChanged', async (accounts) => {
        if (accounts.length === 0) {
            logToConsole('⚠️ MetaMask uzildi', 'warning');
            updateConnectionUI(false);
            enableButtons(false);
            showToast('MetaMask uzildi', 'warning');
        } else {
            userAccount = accounts[0];
            logToConsole(`🔄 Hisob o'zgardi: ${userAccount}`, 'info');
            await refreshBalance();
            showToast('Hisob yangilandi', 'info');
        }
    });

    // Tarmoq o'zgarganda
    window.ethereum.on('chainChanged', (newChainId) => {
        logToConsole(`🔄 Tarmoq o'zgardi: Chain ID ${parseInt(newChainId, 16)}`, 'warning');
        showToast('Tarmoq o\'zgardi. Sahifa yangilanmoqda...', 'warning');
        setTimeout(() => window.location.reload(), 1500);
    });
}


// ─────────── UI Yordamchi Funksiyalar ───────────

/**
 * Ulanish UI sini yangilash
 */
function updateConnectionUI(connected, account = '', balance = '0', chainId = 0, demo = false) {
    isConnected = connected;
    
    const dot = document.getElementById('connectionDot');
    const text = document.getElementById('connectionText');
    const addr = document.getElementById('connectionAddress');
    
    if (connected) {
        dot.classList.add('connected');
        text.textContent = demo ? '🎮 Demo Ulangan' : 'Ulangan';
        addr.textContent = account.slice(0, 6) + '...' + account.slice(-4);
        
        document.getElementById('walletStatus').textContent = demo ? '🎮 Demo Ulangan' : '✅ Ulangan';
        document.getElementById('walletStatus').className = 'info-value success';
        document.getElementById('walletAccount').textContent = account.slice(0, 10) + '...' + account.slice(-6);
        document.getElementById('walletBalance').textContent = parseFloat(balance).toFixed(4) + ' ETH';
        document.getElementById('walletNetwork').textContent = chainId.toString();
        
        document.getElementById('networkName').textContent = demo 
            ? `Demo Localhost (${chainId})` 
            : `Localhost (${chainId})`;
        document.getElementById('chainId').textContent = chainId.toString();
        document.getElementById('accountBalance').textContent = parseFloat(balance).toFixed(4) + ' ETH';
    } else {
        dot.classList.remove('connected');
        text.textContent = 'Wallet Ulash';
        addr.textContent = '';
        
        document.getElementById('walletStatus').textContent = '❌ Ulanmagan';
        document.getElementById('walletStatus').className = 'info-value error';
        document.getElementById('walletAccount').textContent = '—';
        document.getElementById('walletBalance').textContent = '—';
        document.getElementById('walletNetwork').textContent = '—';
    }
}

/**
 * Demo balansni yangilash
 */
function updateDemoBalance() {
    document.getElementById('walletBalance').textContent = parseFloat(DEMO_DATA.balance).toFixed(4) + ' ETH';
    document.getElementById('accountBalance').textContent = parseFloat(DEMO_DATA.balance).toFixed(4) + ' ETH';
    logToConsole(`🔄 Balans yangilandi: ${DEMO_DATA.balance} ETH`, 'info');
}

/**
 * Tugmalarni yoqish/o'chirish
 */
function enableButtons(enabled) {
    const buttons = ['btnGetValue', 'btnGetOwner', 'btnGetInfo', 'btnSetValue', 'btnSetName', 'btnRefresh'];
    buttons.forEach(id => {
        const btn = document.getElementById(id);
        if (btn) btn.disabled = !enabled;
    });
}

/**
 * Tugma loading holati
 */
function setButtonLoading(btnId, loading) {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    
    if (loading) {
        btn.disabled = true;
        btn._originalText = btn.innerHTML;
        btn.innerHTML = '<span class="spinner"></span> Kutilmoqda...';
    } else {
        btn.disabled = false;
        if (btn._originalText) btn.innerHTML = btn._originalText;
    }
}

/**
 * Balansni yangilash
 */
async function refreshBalance() {
    try {
        if (isDemoMode) {
            updateDemoBalance();
            return;
        }
        if (!web3 || !userAccount) return;
        const balance = await web3.eth.getBalance(userAccount);
        const balanceETH = web3.utils.fromWei(balance, 'ether');
        document.getElementById('walletBalance').textContent = parseFloat(balanceETH).toFixed(4) + ' ETH';
        document.getElementById('accountBalance').textContent = parseFloat(balanceETH).toFixed(4) + ' ETH';
        logToConsole(`🔄 Balans yangilandi: ${parseFloat(balanceETH).toFixed(4)} ETH`, 'info');
    } catch (error) {
        handleError('Balans yangilash', error);
    }
}

/**
 * View funksiya natijasini ko'rsatish
 */
function showResult(text) {
    const box = document.getElementById('viewResult');
    const value = document.getElementById('viewResultValue');
    box.style.display = 'block';
    value.textContent = text;
    box.style.animation = 'none';
    void box.offsetWidth;
    box.style.animation = 'fadeInUp 0.3s ease';
}


// ─────────── Konsol Tizimi ───────────

/**
 * Konsolga log yozish
 */
function logToConsole(message, type = 'default') {
    const body = document.getElementById('consoleBody');
    
    // Bo'sh holatni olib tashlash
    const empty = body.querySelector('.empty-console');
    if (empty) empty.remove();
    
    const time = new Date().toLocaleTimeString('uz-UZ', { hour12: false });
    
    const entry = document.createElement('div');
    entry.className = 'log-entry';
    entry.innerHTML = `
        <span class="log-time">${time}</span>
        <span class="log-msg ${type}">${message}</span>
    `;
    
    body.appendChild(entry);
    body.scrollTop = body.scrollHeight;
}

/**
 * Konsolni tozalash
 */
function clearConsole() {
    const body = document.getElementById('consoleBody');
    body.innerHTML = `
        <div class="empty-console">
            <div class="empty-console-icon">🖥️</div>
            <div class="empty-console-text">Konsol tozalandi</div>
        </div>
    `;
}


// ─────────── Toast Bildirishnomalar ───────────

/**
 * Toast xabar ko'rsatish
 */
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
    
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.innerHTML = `<span>${icons[type] || 'ℹ️'}</span> <span>${message}</span>`;
    
    container.appendChild(toast);
    
    // 4 soniyadan keyin o'chirish
    setTimeout(() => {
        toast.classList.add('removing');
        setTimeout(() => toast.remove(), 300);
    }, 4000);
}


// ─────────── Hodisa tinglovchilari ───────────

// Gas inputlar o'zgarganda narxni yangilash
document.getElementById('gasLimit')?.addEventListener('input', updateEstimatedCost);
document.getElementById('gasPrice')?.addEventListener('input', updateEstimatedCost);

// Sahifa yuklanganda
document.addEventListener('DOMContentLoaded', () => {
    logToConsole('🚀 Web3 DApp ishga tushdi', 'info');
    logToConsole('🔗 Hamyonni ulab boshlang (MetaMask yoki Demo rejim)', 'default');
    updateEstimatedCost();
    
    // MetaMask avvaldan ulangan bo'lsa, avtomatik ulash
    if (typeof window.ethereum !== 'undefined') {
        window.ethereum.request({ method: 'eth_accounts' }).then(accounts => {
            if (accounts.length > 0) {
                logToConsole('🔄 Avvalgi sessiya topildi, avtomatik ulanmoqda...', 'info');
                connectWallet();
            }
        });
    }
});
