import { db } from './firebase-config.js';
import { collection, addDoc, getDocs, orderBy, query, doc, updateDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const plantForm = document.getElementById('plantForm');
const loadingText = document.getElementById('loadingText');
loadingText.style.display = 'none';
const IMGBB_API_KEY = 'cb659ceb7db6ca28090f147336c86e10';

let globalPlants = []; 
let chartInstance = null; // চার্ট স্টোর করার জন্য
let currentPlantId = null; // ডিটেইলস ভিউয়ের জন্য

// 🟢 Loader
const showLoader = () => document.getElementById('globalLoader').classList.remove('hidden-loader');
const hideLoader = () => document.getElementById('globalLoader').classList.add('hidden-loader');

// ---------- ১. ডাটা সেভ (Plant + Schedule) ----------
plantForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showLoader();

    const name = document.getElementById('plantName').value;
    const type = document.getElementById('plantType').value;
    const category = document.getElementById('plantCategory').value;
    const cost = Number(document.getElementById('plantCost').value);
    const date = document.getElementById('plantDate').value;
    const waterFreq = Number(document.getElementById('waterFreq').value) || 2;
    const fertFreq = Number(document.getElementById('fertFreq').value) || 15;
    const imageFile = document.getElementById('plantImage').files[0];

    // আজকের তারিখের সাথে ফ্রিকোয়েন্সি যোগ করে নেক্সট ডেট বের করা
    const today = new Date();
    const nextWater = new Date(today); nextWater.setDate(today.getDate() + waterFreq);
    const nextFert = new Date(today); nextFert.setDate(today.getDate() + fertFreq);

    let imageUrl = 'https://i.ibb.co/XpbQKQw/plant-placeholder.png'; 

    try {
        if (imageFile) {
            const formData = new FormData();
            formData.append('image', imageFile);
            const res = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, { method: 'POST', body: formData });
            const data = await res.json();
            if(data.success) imageUrl = data.data.url;
        }

        await addDoc(collection(db, "plants"), {
            name, type, category, cost, planted_at: date,
            image: imageUrl, timestamp: new Date(),
            waterFreq, fertFreq,
            nextWater: nextWater.toISOString().split('T')[0], // YYYY-MM-DD
            nextFert: nextFert.toISOString().split('T')[0]
        });

        Swal.fire({ title: 'Saved! 🌱', icon: 'success', timer: 1500, showConfirmButton: false });
        plantForm.reset();
        loadAllData();
        window.switchTab('tab-tree'); 

    } catch (error) {
        console.error("Error:", error);
        Swal.fire('Error', 'Something went wrong', 'error');
    } finally {
        hideLoader();
    }
});

// ---------- ২. ডাটা রেন্ডারিং + Task Logic + Chart ----------
async function loadAllData() {
    try {
        const qPlants = query(collection(db, "plants"), orderBy("timestamp", "desc"));
        const plantSnap = await getDocs(qPlants);
        
        const qTrans = query(collection(db, "transactions"), orderBy("timestamp", "desc"));
        const transSnap = await getDocs(qTrans);

        const plantList = document.getElementById('plantList');
        const expenseList = document.getElementById('expenseList');
        const recentList = document.getElementById('recentList');
        const todoList = document.getElementById('todoList');
        
        plantList.innerHTML = '';
        expenseList.innerHTML = '';
        recentList.innerHTML = '';
        todoList.innerHTML = '';
        globalPlants = [];

        let totalPlants = 0;
        let totalExpense = 0;
        let totalIncome = 0;
        let categoryCosts = { 'Tree': 0, 'Vine': 0, 'Flower': 0, 'Herb': 0, 'Others': 0 };
        const todayStr = new Date().toISOString().split('T')[0];
        let hasTask = false;

        // 🟢 Plants Loop
        plantSnap.forEach((doc) => {
            const plant = doc.data();
            const pId = doc.id;
            globalPlants.push({ name: plant.name, id: pId });

            totalPlants++;
            totalExpense += (plant.cost || 0);
            
            // Analytics Data Prep
            const cat = plant.category || 'Tree';
            if(categoryCosts[cat] !== undefined) categoryCosts[cat] += plant.cost;
            else categoryCosts['Others'] += plant.cost;

            // 🟢 Feature 3: Task Logic
            if(plant.nextWater <= todayStr) {
                hasTask = true;
                todoList.innerHTML += `
                    <div class="glass todo-card" onclick="updateTask('${pId}', 'water', ${plant.waterFreq})">
                        <div class="todo-check"><i class="fas fa-check"></i></div>
                        <div>
                            <h5>${plant.name} - পানি দিন 💧</h5>
                            <small class="text-muted">Due: ${plant.nextWater}</small>
                        </div>
                    </div>`;
            }
            if(plant.nextFert <= todayStr) {
                hasTask = true;
                todoList.innerHTML += `
                    <div class="glass todo-card" onclick="updateTask('${pId}', 'fert', ${plant.fertFreq})">
                        <div class="todo-check" style="border-color:#f59e0b"><i class="fas fa-check"></i></div>
                        <div>
                            <h5>${plant.name} - সার দিন 💊</h5>
                            <small class="text-muted">Due: ${plant.nextFert}</small>
                        </div>
                    </div>`;
            }

            // Masonry Card
            const isVine = plant.category === 'Vine' ? 'vine-type' : '';
            // Store full object including ID for details
            const plantObj = { ...plant, id: pId };
            const plantStr = encodeURIComponent(JSON.stringify(plantObj));

            plantList.innerHTML += `
                <div class="plant-card ${isVine}" onclick="openPlantDetail('${plantStr}')">
                    <img src="${plant.image}" loading="lazy">
                    <div class="p-content">
                        <h4>${plant.name}</h4>
                        <span class="tag">${plant.category || 'Tree'}</span>
                        <p style="font-size:0.75rem; color:#94a3b8; margin-top:5px;">
                            <i class="fas fa-tint"></i> Next: ${plant.nextWater}
                        </p>
                    </div>
                </div>
            `;

            if(totalPlants <= 10) { // সংখ্যা একটু বাড়ালাম যাতে বেশি দেখা যায়
                 // 🔴 এখানে onclick ইভেন্ট যোগ করা হয়েছে
                 recentList.innerHTML += `
                    <div class="glass mini-card" onclick="openPlantDetail('${plantStr}')" style="cursor:pointer;">
                        <img src="${plant.image}">
                        <h5>${plant.name}</h5>
                        <span>${plant.type}</span>
                    </div>`;
            }
        });

        if(!hasTask) {
            todoList.innerHTML = `<div class="glass todo-card empty-state"><i class="fas fa-check-circle"></i> <p>কোনো কাজ বাকি নেই!</p></div>`;
        }

        // 🟢 Transactions Loop
        transSnap.forEach((doc) => {
            const trans = doc.data();
            if (trans.type === 'Income') {
                totalIncome += Number(trans.amount);
                expenseList.innerHTML += renderTransItem(trans, true);
            } else {
                totalExpense += Number(trans.amount);
                categoryCosts['Others'] += Number(trans.amount); // Add general expense to 'Others' or specific if tracked
                expenseList.innerHTML += renderTransItem(trans, false);
            }
        });

        // Update Stats
        document.getElementById('totalExpenseDisplay').innerText = totalExpense + ' ৳';
        document.getElementById('totalIncomeDisplay').innerText = totalIncome + ' ৳';
        document.getElementById('totalCostDisplay').innerText = totalExpense + '৳';
        document.getElementById('totalPlantsDisplay').innerText = totalPlants;

        // 🟢 Feature 4: Render Chart
        renderChart(categoryCosts);

    } catch (error) {
        console.error("Error loading:", error);
    }
}

function renderTransItem(trans, isIncome) {
    const color = isIncome ? '#d1fae5' : '#fee2e2';
    const textColor = isIncome ? '#10b981' : '#ef4444';
    const icon = isIncome ? 'fa-coins' : 'fa-shopping-basket';
    const sign = isIncome ? '+' : '-';
    return `
        <li>
            <div style="display:flex; align-items:center; gap:10px;">
                <div style="width:30px; height:30px; background:${color}; border-radius:50%; flex-shrink:0; display:flex; align-items:center; justify-content:center; color:${textColor};">
                    <i class="fas ${icon}"></i>
                </div>
                <div>
                    <h5 style="margin:0;">${trans.plantName}</h5>
                    <small style="color:#94a3b8;">${trans.date}</small>
                </div>
            </div>
            <strong style="color:${textColor};">${sign}${trans.amount}৳</strong>
        </li>`;
}

// ---------- ৩. Task Update Function ----------
window.updateTask = async function(id, type, freq) {
    showLoader();
    try {
        const today = new Date();
        const nextDate = new Date(today);
        nextDate.setDate(today.getDate() + freq); // Add frequency days
        const nextDateStr = nextDate.toISOString().split('T')[0];

        const updateData = type === 'water' ? { nextWater: nextDateStr } : { nextFert: nextDateStr };
        
        await updateDoc(doc(db, "plants", id), updateData);
        
        Swal.fire({
            icon: 'success',
            title: 'কাজ সম্পন্ন! ✅',
            text: `পরবর্তী তারিখ: ${nextDateStr}`,
            timer: 1500,
            showConfirmButton: false
        });
        loadAllData();
    } catch (e) {
        console.error(e);
    } finally {
        hideLoader();
    }
}

// ---------- ৪. Chart Logic ----------
function renderChart(data) {
    const ctx = document.getElementById('expenseChart').getContext('2d');
    
    // Destroy previous chart if exists
    if(chartInstance) chartInstance.destroy();

    chartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: Object.keys(data),
            datasets: [{
                data: Object.values(data),
                backgroundColor: ['#059669', '#34d399', '#f59e0b', '#8b5cf6', '#94a3b8'],
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            cutout: '70%',
            plugins: {
                legend: { position: 'bottom', labels: { usePointStyle: true } }
            }
        }
    });
}

// ---------- ৫. Detail View & Timeline (Feature 2) ----------
window.openPlantDetail = async function(plantStr) {
    const plant = JSON.parse(decodeURIComponent(plantStr));
    currentPlantId = plant.id; // Store ID for timeline upload
    
    document.getElementById('detailImg').src = plant.image;
    document.getElementById('detailName').innerText = plant.name;
    document.getElementById('detailDate').innerText = plant.planted_at;
    document.getElementById('detailCost').innerText = (plant.cost || 0) + ' ৳';
    document.getElementById('detailBadge').innerText = plant.category || 'Tree';
    document.getElementById('detailFreq').innerText = `Water: ${plant.waterFreq || 2}d`;

    // Calculate Age
    const diffTime = Math.abs(new Date() - new Date(plant.planted_at));
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
    document.getElementById('detailAge').innerText = diffDays + ' Days';

    // Load Timeline Photos
    loadTimeline(plant.id);

    // Load Notes
    loadNotes(plant.id);

    document.getElementById('plant-detail').classList.remove('hidden-section');
    document.querySelector('.dock-nav').style.display = 'none';
}

async function loadTimeline(id) {
    const grid = document.getElementById('timelineGrid');
    grid.innerHTML = '<p>Loading updates...</p>';
    
    try {
        // Sub-collection 'gallery'
        const q = query(collection(db, "plants", id, "gallery"), orderBy("timestamp", "desc"));
        const snap = await getDocs(q);
        
        grid.innerHTML = '';
        if(snap.empty) {
            grid.innerHTML = '<p style="font-size:0.8rem; color:#94a3b8; padding:10px;">কোনো আপডেট ছবি নেই।</p>';
            return;
        }

        snap.forEach(doc => {
            const data = doc.data();
            grid.innerHTML += `
                <div style="text-align:center;">
                    <img src="${data.url}" onclick="window.open('${data.url}')">
                    <small style="display:block; font-size:0.6rem; color:#64748b;">${new Date(data.timestamp.toDate()).toLocaleDateString()}</small>
                </div>
            `;
        });
    } catch(e) {
        console.log("No timeline collection yet");
        grid.innerHTML = '';
    }
}

// Timeline Upload Logic
window.triggerTimelineUpload = () => document.getElementById('timelineInput').click();

document.getElementById('timelineInput').addEventListener('change', async function(e) {
    if(!currentPlantId || !this.files[0]) return;
    
    showLoader();
    const file = this.files[0];
    const formData = new FormData();
    formData.append('image', file);
    
    try {
        const res = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, { method: 'POST', body: formData });
        const data = await res.json();
        
        if(data.success) {
            // Save to sub-collection
            await addDoc(collection(db, "plants", currentPlantId, "gallery"), {
                url: data.data.url,
                timestamp: new Date()
            });
            Swal.fire('Updated!', 'New growth photo added.', 'success');
            loadTimeline(currentPlantId);
        }
    } catch(e) {
        console.error(e);
        Swal.fire('Error', 'Upload failed', 'error');
    } finally {
        hideLoader();
    }
});

window.closeDetail = function() {
    document.getElementById('plant-detail').classList.add('hidden-section');
    document.querySelector('.dock-nav').style.display = 'flex';
}

// ---------- Other Modals (Same as before) ----------
window.openTransModal = function() {
    let staticOptions = `
        <option value="Fertilizer (সার)">
        <option value="Pot (টব)">
        <option value="Tools (কাঁচি/শাওল)">
        <option value="Pesticide (কীটনাশক)">
    `;
    globalPlants.forEach(plant => { staticOptions += `<option value="${plant.name}">`; });
    document.getElementById('itemSuggestions').innerHTML = staticOptions;
    document.getElementById('transModal').classList.remove('hidden-section');
}
window.closeTransModal = function() { document.getElementById('transModal').classList.add('hidden-section'); }

document.getElementById('transForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    showLoader();
    const type = document.querySelector('input[name="transType"]:checked').value;
    const itemName = document.getElementById('transItemName').value; 
    const amount = Number(document.getElementById('transAmount').value);
    const note = document.getElementById('transNote').value;
    const date = document.getElementById('transDate').value;

    try {
        await addDoc(collection(db, "transactions"), { type, plantName: itemName, amount, note, date, timestamp: new Date() });
        closeTransModal();
        document.getElementById('transForm').reset();
        loadAllData(); 
        Swal.fire({ icon: 'success', title: 'হিসাব যুক্ত হয়েছে 💰', showConfirmButton: false, timer: 1500 });
    } catch (error) { console.error(error); } finally { hideLoader(); }
});

// Weather API
// Weather API (Fixed for Satkhira)
const WEATHER_API_KEY = 'ce679eabe557ed2185939b1b917cf9b8'; 

async function fetchWeather() {
    try {
        // সরাসরি Satkhira লোকেশন সেট করা হয়েছে
        const url = `https://api.openweathermap.org/data/2.5/weather?q=Satkhira&units=metric&appid=${WEATHER_API_KEY}`;
        
        const res = await fetch(url);
        const data = await res.json();
        
        document.getElementById('weatherTemp').innerText = `${Math.round(data.main.temp)}°C`;
        document.getElementById('weatherDesc').innerText = `সাতক্ষীরা, ${data.weather[0].main}`;
        document.getElementById('weatherIcon').src = `https://openweathermap.org/img/wn/${data.weather[0].icon}@2x.png`;
    } catch(e) {
        console.log("Weather Error:", e);
        document.getElementById('weatherDesc').innerText = "নেটওয়ার্ক চেক করুন";
    }
}
fetchWeather();
loadAllData();

// Eye Button Logic (Hide/Show)
window.toggleValue = function(elementId, icon) {
    const el = document.getElementById(elementId);
    
    // ডাটা অ্যাট্রিবিউটে আসল ভ্যালু সেভ করা আছে কি না চেক করা
    if (!el.dataset.original) {
        el.dataset.original = el.innerText; // প্রথমবার আসল ভ্যালু সেভ করে রাখা
    }

    if (el.innerText === '****') {
        // যদি লুকানো থাকে, তবে দেখাও
        el.innerText = el.dataset.original;
        icon.classList.remove('fa-eye-slash');
        icon.classList.add('fa-eye');
    } else {
        // যদি দেখা যায়, তবে লুকাও
        el.innerText = '****';
        icon.classList.remove('fa-eye');
        icon.classList.add('fa-eye-slash');
    }
}

// ---------- ৬. Note System (New Feature) ----------

// ক) নোট সেভ করা
window.saveNote = async function() {
    const input = document.getElementById('noteInput');
    const text = input.value.trim();

    if (!text || !currentPlantId) return;

    showLoader();
    try {
        await addDoc(collection(db, "plants", currentPlantId, "notes"), {
            text: text,
            timestamp: new Date()
        });

        input.value = '';
        loadNotes(currentPlantId);
        
        const Toast = Swal.mixin({ toast: true, position: 'top-end', showConfirmButton: false, timer: 1500 });
        Toast.fire({ icon: 'success', title: 'নোট লেখা হয়েছে 📝' });

    } catch (error) {
        console.error("Note Error:", error);
    } finally {
        hideLoader();
    }
}

// খ) নোট লোড করা
async function loadNotes(id) {
    const list = document.getElementById('noteListDisplay');
    list.innerHTML = '<li style="text-align:center; color:#94a3b8;">লোড হচ্ছে...</li>';

    try {
        const q = query(collection(db, "plants", id, "notes"), orderBy("timestamp", "desc"));
        const snap = await getDocs(q);

        list.innerHTML = '';
        if (snap.empty) {
            list.innerHTML = '<li style="color:#94a3b8; font-size:0.9rem; text-align:center;">কোনো নোট নেই।</li>';
            return;
        }

        snap.forEach(doc => {
            const note = doc.data();
            const dateObj = note.timestamp.toDate();
            const dateStr = dateObj.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
            const timeStr = dateObj.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

            list.innerHTML += `
                <li class="note-item">
                    <span class="note-date">${dateStr} at ${timeStr}</span>
                    <span class="note-text">${note.text}</span>
                </li>
            `;
        });

    } catch (e) {
        console.log("No notes collection yet");
        list.innerHTML = '<li style="color:#94a3b8;">প্রথম নোটটি লিখুন!</li>';
    }
}