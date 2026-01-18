import { db } from './firebase-config.js';
import { collection, addDoc, getDocs, orderBy, query } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const plantForm = document.getElementById('plantForm');
const loadingText = document.getElementById('loadingText');
loadingText.style.display = 'none'; // Initially hide
const IMGBB_API_KEY = 'cb659ceb7db6ca28090f147336c86e10';

// গ্লোবাল ভেরিয়েবল (গাছের লিস্ট ড্রপডাউনে দেখানোর জন্য)
let globalPlants = []; 

// 🟢 Loader Functions
const showLoader = () => document.getElementById('globalLoader').classList.remove('hidden-loader');
const hideLoader = () => document.getElementById('globalLoader').classList.add('hidden-loader');

// ---------- ১. ডাটা সেভ ----------
plantForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showLoader(); // লোডার অন

    const name = document.getElementById('plantName').value;
    const type = document.getElementById('plantType').value;
    const category = document.getElementById('plantCategory').value;
    const cost = Number(document.getElementById('plantCost').value);
    const date = document.getElementById('plantDate').value;
    const imageFile = document.getElementById('plantImage').files[0];

    let imageUrl = 'https://i.ibb.co/XpbQKQw/plant-placeholder.png'; 

    try {
        if (imageFile) {
            const formData = new FormData();
            formData.append('image', imageFile);
            const res = await fetch(`https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`, {
                method: 'POST', body: formData
            });
            const data = await res.json();
            if(data.success) imageUrl = data.data.url;
        }

        await addDoc(collection(db, "plants"), {
            name: name, type: type, category: category, cost: cost, planted_at: date,
            image: imageUrl, timestamp: new Date()
        });

        // 🟢 সফল হলে সুন্দর পপআপ
        Swal.fire({
            title: 'চমৎকার! 🌱',
            text: 'নতুন গাছ বাগানে যুক্ত হয়েছে!',
            icon: 'success',
            confirmButtonColor: '#2e7d32',
            confirmButtonText: 'ঠিক আছে'
        });

        plantForm.reset();
        document.getElementById('fileChosen').textContent = 'No file chosen';
        loadAllData();
        // Switch back to tree tab or home
        window.switchTab('tab-tree'); 

    } catch (error) {
        console.error("Error:", error);
        // 🔴 এরর হলে পপআপ
        Swal.fire({
            title: 'ওহ না!',
            text: 'কোথাও একটা সমস্যা হয়েছে।',
            icon: 'error',
            confirmButtonColor: '#d33'
        });
    } finally {
        hideLoader(); // লোডার অফ
    }
});

// ১. মডাল ওপেন ফাংশন (আপডেট করা হয়েছে)
window.openTransModal = function() {
    const dataList = document.getElementById('itemSuggestions');
    
    // আগের স্ট্যাটিক অপশনগুলো রেখে, নতুন করে গাছের নাম ঢোকানো
    // টিপস: আমরা শুধু স্ট্যাটিক ভ্যালুগুলো রাখব, তারপর ডায়নামিক গুলো অ্যাড করব
    let staticOptions = `
        <option value="Fertilizer (সার)">
        <option value="Cocopit">
        <option value="Pot (টব)">
        <option value="Tools (কাঁচি/শাওল)">
        <option value="Seeds (বীজ)">
        <option value="Labor Cost (মালী খরচ)">
    `;

    // গ্লোবাল প্লান্ট লিস্ট থেকে অপশন বানানো
    globalPlants.forEach(plant => {
        staticOptions += `<option value="${plant.name} (Tree)">`;
    });

    dataList.innerHTML = staticOptions;

    // মডাল দেখানো
    document.getElementById('transModal').classList.remove('hidden-section');
}

window.closeTransModal = function() {
    document.getElementById('transModal').classList.add('hidden-section');
}

// ২. সাবমিট ইভেন্ট (সামান্য চেঞ্জ - আইডি নাম বদলেছে)
document.getElementById('transForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    showLoader(); // লোডার অন
    
    const type = document.querySelector('input[name="transType"]:checked').value;
    
    // 🔴 পরিবর্তন: এখন value নিচ্ছি ইনপুট বক্স থেকে
    const itemName = document.getElementById('transItemName').value; 
    
    const amount = Number(document.getElementById('transAmount').value);
    const note = document.getElementById('transNote').value;
    const date = document.getElementById('transDate').value;

    try {
        await addDoc(collection(db, "transactions"), {
            type: type,
            plantName: itemName, // আগে plantName ছিল, এখন যেকোনো নাম হতে পারে
            amount: amount,
            note: note,
            date: date,
            timestamp: new Date()
        });

        closeTransModal();
        
        Swal.fire({
            position: 'top-end', // কর্নারে ছোট পপআপ
            icon: 'success',
            title: 'হিসাব যুক্ত হয়েছে 💰',
            showConfirmButton: false,
            timer: 1500
        });

        document.getElementById('transForm').reset();
        loadAllData(); 

    } catch (error) {
        console.error("Error:", error);
        Swal.fire('Error', 'সমস্যা হয়েছে!', 'error');
    } finally {
        hideLoader(); // লোডার অফ
    }
});

// ---------- ২. ডাটা রেন্ডারিং ----------
async function loadAllData() {
    try {
        // ক) গাছের ডাটা আনা
        const qPlants = query(collection(db, "plants"), orderBy("timestamp", "desc"));
        const plantSnap = await getDocs(qPlants);
        
        // খ) লেনদেনের ডাটা আনা (transactions collection)
        const qTrans = query(collection(db, "transactions"), orderBy("timestamp", "desc"));
        const transSnap = await getDocs(qTrans);

        const plantList = document.getElementById('plantList');
        const expenseList = document.getElementById('expenseList');
        const recentList = document.getElementById('recentList');
        
        plantList.innerHTML = '';
        expenseList.innerHTML = '';
        recentList.innerHTML = '';
        globalPlants = []; // Reset for dropdown

        let totalPlants = 0;
        let totalExpense = 0;
        let totalIncome = 0;

        // --- ধাপ ১: গাছের প্রাথমিক খরচ যোগ করা ---
        plantSnap.forEach((doc) => {
            const plant = doc.data();
            globalPlants.push({ name: plant.name }); // ড্রপডাউনের জন্য নাম রাখা

            totalPlants++;
            const initialCost = Number(plant.cost || 0);
            totalExpense += initialCost;

            const isVine = plant.category === 'Vine' ? 'vine-type' : '';
            const plantDataStr = encodeURIComponent(JSON.stringify(plant));

            // ২.১ Masonry Plant Card
            const plantHtml = `
                <div class="plant-card ${isVine}" onclick="openPlantDetail('${plantDataStr}')">
                    <img src="${plant.image}" loading="lazy">
                    <div class="p-content">
                        <h4>${plant.name}</h4>
                        <span class="tag">${plant.category || 'Tree'}</span>
                        <p style="font-size:0.75rem; color:#94a3b8; margin-top:5px;">
                            <i class="fas fa-calendar-alt"></i> ${plant.planted_at}
                        </p>
                    </div>
                </div>
            `;
            plantList.innerHTML += plantHtml;

            // Profit List এ প্রাথমিক খরচ দেখানো
            if(initialCost > 0) {
                expenseList.innerHTML += `
                    <li>
                        <div style="display:flex; align-items:center; gap:10px;">
                            <div style="width:30px; height:30px; background:#fee2e2; border-radius:50%; flex-shrink:0; display:flex; align-items:center; justify-content:center; color:#ef4444;">
                                <i class="fas fa-seedling"></i>
                            </div>
                            <div>
                                <h5 style="margin:0;">${plant.name}</h5>
                                <small style="color:#94a3b8;">Initial Cost</small>
                            </div>
                        </div>
                        <strong style="color:#ef4444;">-${initialCost}৳</strong>
                    </li>
                `;
            }

            // ২.৩ Recent Mini Cards (Horizontal Scroll)
            if(totalPlants <= 5) {
                 recentList.innerHTML += `
                    <div class="glass mini-card">
                        <img src="${plant.image}">
                        <h5>${plant.name}</h5>
                        <span>${plant.type}</span>
                    </div>
                 `;
            }
        });

        // --- ধাপ ২: নতুন লেনদেনগুলো যোগ করা ---
        transSnap.forEach((doc) => {
            const trans = doc.data();
            
            let icon, color, iconColor, sign, amountColor;

            if (trans.type === 'Income') {
                totalIncome += Number(trans.amount);
                icon = 'fa-coins';
                color = '#d1fae5'; // Light Green
                iconColor = '#10b981';
                sign = '+';
                amountColor = '#10b981';
            } else {
                totalExpense += Number(trans.amount);
                icon = 'fa-shopping-basket';
                color = '#fee2e2'; // Light Red
                iconColor = '#ef4444';
                sign = '-';
                amountColor = '#ef4444';
            }

            expenseList.innerHTML += `
                <li>
                    <div style="display:flex; align-items:center; gap:10px;">
                        <div style="width:30px; height:30px; background:${color}; border-radius:50%; flex-shrink:0; display:flex; align-items:center; justify-content:center; color:${iconColor};">
                            <i class="fas ${icon}"></i>
                        </div>
                        <div>
                            <h5 style="margin:0;">${trans.plantName}</h5>
                            <small style="color:#94a3b8;">${trans.note} (${trans.date})</small>
                        </div>
                    </div>
                    <strong style="color:${amountColor};">${sign}${trans.amount}৳</strong>
                </li>
            `;
        });

        // মোট হিসাব আপডেট
        document.getElementById('totalExpenseDisplay').innerText = totalExpense + ' ৳';
        document.getElementById('totalIncomeDisplay').innerText = totalIncome + ' ৳';
        document.getElementById('totalCostDisplay').innerText = totalExpense + '৳'; // Home Dashboard
        document.getElementById('totalPlantsDisplay').innerText = totalPlants;

    } catch (error) {
        console.error("Error loading:", error);
    }
}

// Initial Load
loadAllData();

window.openPlantDetail = function(plantStr) {
    const plant = JSON.parse(decodeURIComponent(plantStr));
    const detailSection = document.getElementById('plant-detail');

    // ডাটা বসানো
    document.getElementById('detailImg').src = plant.image;
    document.getElementById('detailName').innerText = plant.name;
    document.getElementById('detailType').innerText = plant.type;
    document.getElementById('detailDate').innerText = plant.planted_at;
    document.getElementById('detailCost').innerText = (plant.cost || 0) + ' ৳';
    document.getElementById('detailBadge').innerText = plant.category || 'Tree';

    // বয়স বের করা
    const diffTime = Math.abs(new Date() - new Date(plant.planted_at));
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)); 
    document.getElementById('detailAge').innerText = diffDays + ' Days';

    // সেকশন দেখানো
    detailSection.classList.remove('hidden-section');
    
    // Bottom Nav লুকিয়ে ফেলা (অপশনাল, দেখতে সুন্দর লাগে)
    document.querySelector('.dock-nav').style.display = 'none';
}

window.closeDetail = function() {
    document.getElementById('plant-detail').classList.add('hidden-section');
    // Nav আবার দেখানো
    document.querySelector('.dock-nav').style.display = 'flex';
}

// ---------- ৩. Weather API সেটআপ (New Feature) ----------

const WEATHER_API_KEY = '19799630953835616335133642398509'; // এটা একটা ফ্রি ডেমো কি (কাজ না করলে নিজেরটা নিও)

function fetchWeather() {
    const iconEl = document.getElementById('weatherIcon');
    const tempEl = document.getElementById('weatherTemp');
    const descEl = document.getElementById('weatherDesc');

    // ১. ব্রাউজার থেকে লোকেশন পারমিশন চাওয়া
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(async (position) => {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;

            try {
                // ২. API কল করা (মেট্রিক ইউনিটে, মানে সেলসিয়াস)
                const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${WEATHER_API_KEY}`;
                
                const res = await fetch(url);
                const data = await res.json();

                // ৩. ডাটা সাজানো
                const temp = Math.round(data.main.temp); // তাপমাত্রা (যেমন: 32)
                const location = data.name; // শহরের নাম (যেমন: Dhaka)
                const weatherCondition = data.weather[0].main; // (যেমন: Clouds, Rain)
                const iconCode = data.weather[0].icon; // আইকন কোড

                // ৪. বাংলায় কন্ডিশন কনভার্ট করা (অপশনাল)
                let conditionBangla = weatherCondition;
                if(weatherCondition === 'Clear') conditionBangla = 'রৌদ্রোজ্জ্বল ☀️';
                if(weatherCondition === 'Clouds') conditionBangla = 'মেঘলা ☁️';
                if(weatherCondition === 'Rain') conditionBangla = 'বৃষ্টি হচ্ছে 🌧️';
                if(weatherCondition === 'Haze') conditionBangla = 'কুয়াশা 🌫️';

                // ৫. UI আপডেট করা
                tempEl.innerText = `${location}, ${temp}°C`;
                descEl.innerText = conditionBangla;
                iconEl.src = `https://openweathermap.org/img/wn/${iconCode}@2x.png`;

            } catch (error) {
                console.error("Weather Error:", error);
                descEl.innerText = "ডাটা পাওয়া যায়নি";
            }

        }, (error) => {
            // যদি ইউজার লোকেশন না দেয়, ডিফল্ট ঢাকা দেখাবে
            console.log("Location Denied. Showing Default Dhaka Weather.");
            fetchDefaultWeather(); 
        });
    } else {
        descEl.innerText = "GPS নট সাপোর্টেড";
    }
}

// যদি লোকেশন অফ থাকে তবে ডিফল্ট (ঢাকা) এর আবহাওয়া দেখাবে
async function fetchDefaultWeather() {
    try {
        const url = `https://api.openweathermap.org/data/2.5/weather?q=Dhaka&units=metric&appid=${WEATHER_API_KEY}`;
        const res = await fetch(url);
        const data = await res.json();
        
        document.getElementById('weatherTemp').innerText = `ঢাকা, ${Math.round(data.main.temp)}°C`;
        document.getElementById('weatherDesc').innerText = data.weather[0].main;
        document.getElementById('weatherIcon').src = `https://openweathermap.org/img/wn/${data.weather[0].icon}@2x.png`;
    } catch(e) {
        console.log(e);
    }
}

// অ্যাপ রান হলে আবহাওয়া লোড করো
fetchWeather();