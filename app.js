
"use strict";



const CONFIG = {
    LOADING_PRICE: 25000,
    UNLOADING_PRICE: 40000,
    TRANSFER_PRICE: 15000,

    MAX_WORKERS: 100,

    STORAGE_KEY: "boc-hang-pro-v2.1"
};




let mode = "normal";

let currentResult = null;

let toastTimeout = null;


const DEFAULT_DATA = {
    mode: "normal",

    weight: "",
    transferWeight: "",

    loadingNames: [],
    unloadingNames: []
};




const $ = (id) => document.getElementById(id);

const elements = {
    weight: $("weight"),
    transferWeight: $("transferWeight"),

    transferGroup: $("transferGroup"),
    transferPrice: $("transferPrice"),

    weightHint: $("weightHint"),
    remainingWeight: $("remainingWeight"),

    loadingCount: $("loadingCount"),
    unloadingCount: $("unloadingCount"),

    loadingNames: $("loadingNames"),
    unloadingNames: $("unloadingNames"),

    totalMoney: $("totalMoney"),
    loadingMoney: $("loadingMoney"),
    unloadingMoney: $("unloadingMoney"),

    totalWeight: $("totalWeight"),
    totalWorkers: $("totalWorkers"),

    loadingAverage: $("loadingAverage"),
    unloadingAverage: $("unloadingAverage"),

    resultList: $("resultList"),
    paymentTotal: $("paymentTotal"),
    calculationText: $("calculationText"),

    calculateButton: $("calculateButton"),
    copyButton: $("copyButton"),
    resetButton: $("resetButton"),

    errorMessage: $("errorMessage"),

    toast: $("toast"),
    toastMessage: $("toastMessage")
};



function formatMoney(value) {

    return new Intl.NumberFormat("vi-VN", {
        maximumFractionDigits: 0
    }).format(value) + " ₫";
}



function formatNumber(value) {

    return new Intl.NumberFormat("vi-VN", {
        maximumFractionDigits: 3
    }).format(value);
}



function toTon(weight) {

    return weight / 1000;
}



function normalizeName(name) {

    return name
        .trim()
        .replace(/\s+/g, " ")
        .normalize("NFC")
        .toLocaleLowerCase("vi-VN");
}



function cleanName(name) {

    return name.trim().replace(/\s+/g, " ");
}



function clampCount(value) {

    const number = Number(value);

    if (!Number.isFinite(number)) {
        return 0;
    }

    return Math.max(
        0,
        Math.min(
            CONFIG.MAX_WORKERS,
            Math.floor(number)
        )
    );
}




function showToast(message, type = "success") {

    elements.toastMessage.textContent = message;

    elements.toast.classList.toggle(
        "error",
        type === "error"
    );

    elements.toast.querySelector(
        ".toast-icon"
    ).textContent = type === "error" ? "!" : "✓";

    elements.toast.classList.add("show");

    clearTimeout(toastTimeout);

    toastTimeout = setTimeout(() => {

        elements.toast.classList.remove("show");

    }, 3000);
}




function setMode(newMode, shouldCalculate = true) {

    mode = newMode === "transfer"
        ? "transfer"
        : "normal";

    const isTransfer = mode === "transfer";

    
    document.querySelectorAll(".mode-button")
        .forEach(button => {

            const active =
                button.dataset.mode === mode;

            button.classList.toggle(
                "active",
                active
            );

            button.setAttribute(
                "aria-pressed",
                String(active)
            );
        });


   
    elements.transferGroup.classList.toggle(
        "hidden",
        !isTransfer
    );

    elements.transferPrice.classList.toggle(
        "hidden",
        !isTransfer
    );

    elements.transferWeight.disabled = !isTransfer;

    updateWeightInfo();

    if (shouldCalculate) {

        calculate();
    }
}



function getNames(container) {

    return Array.from(
        container.querySelectorAll("input")
    ).map(input => input.value);
}



function renderNameInputs(container, count, names = []) {

    count = clampCount(count);

    container.replaceChildren();

    const fragment =
        document.createDocumentFragment();

    for (let i = 0; i < count; i++) {

        const wrapper =
            document.createElement("div");

        wrapper.className = "name-item";


        // Số thứ tự
        const index =
            document.createElement("span");

        index.className = "name-index";

        index.textContent =
            String(i + 1).padStart(2, "0");


        // Ô nhập tên
        const input =
            document.createElement("input");

        input.type = "text";

        input.placeholder =
            `Nhập tên người ${i + 1}`;

        input.value = names[i] || "";

        input.autocomplete = "off";
        input.maxLength = 80;


        const groupName =
            container === elements.loadingNames
                ? "bốc lên"
                : "bốc xuống";

        input.setAttribute(
            "aria-label",
            `Tên người ${groupName} thứ ${i + 1}`
        );


        wrapper.append(index, input);

        fragment.appendChild(wrapper);
    }

    container.appendChild(fragment);
}



function updateWorkerCount(type) {

    const isLoading = type === "loading";

    const countInput = isLoading
        ? elements.loadingCount
        : elements.unloadingCount;

    const namesContainer = isLoading
        ? elements.loadingNames
        : elements.unloadingNames;


  
    const oldNames = getNames(namesContainer);

    const count = clampCount(countInput.value);

    countInput.value = count;


    
    renderNameInputs(
        namesContainer,
        count,
        oldNames
    );

    calculate();
}




function updateWeightInfo() {

    const weight =
        Number(elements.weight.value);

    const transferWeight = mode === "transfer"
        ? Number(elements.transferWeight.value)
        : 0;


    
    if (elements.weight.value.trim() === "") {

        elements.weightHint.textContent =
            "Nhập khối lượng hàng theo kg";

    } else if (
        Number.isFinite(weight) &&
        weight >= 0
    ) {

        elements.weightHint.textContent =
            `Tương đương ${formatNumber(toTon(weight))} tấn`;

    } else {

        elements.weightHint.textContent =
            "Khối lượng không hợp lệ";
    }


    
    const remaining = weight - transferWeight;

    if (
        mode === "transfer" &&
        (
            elements.weight.value.trim() === "" ||
            elements.transferWeight.value.trim() === ""
        )
    ) {

        elements.remainingWeight.textContent = "— kg";

    } else {

        elements.remainingWeight.textContent =
            Number.isFinite(remaining) &&
            remaining >= 0 &&
            transferWeight >= 0

                ? `${formatNumber(remaining)} kg`

                : "Không hợp lệ";
    }
}





function isEmptyForm() {

    const weightEmpty =
        elements.weight.value.trim() === "";

    const transferEmpty =
        mode !== "transfer" ||
        elements.transferWeight.value.trim() === "";

    const loadingEmpty =
        getNames(elements.loadingNames).every(
            name => name.trim() === ""
        );

    const unloadingEmpty =
        getNames(elements.unloadingNames).every(
            name => name.trim() === ""
        );

    return (
        weightEmpty &&
        transferEmpty &&
        loadingEmpty &&
        unloadingEmpty
    );
}




function validateData(data) {

    const {
        weight,
        transferWeight,
        loadingNames,
        unloadingNames
    } = data;


   
    if (
        elements.weight.value.trim() === "" ||
        !Number.isFinite(weight) ||
        weight <= 0
    ) {

        return "Vui lòng nhập tổng khối lượng lớn hơn 0.";
    }


    
    if (!Number.isSafeInteger(weight)) {

        return "Khối lượng hàng phải là số nguyên kg hợp lệ.";
    }


   
    if (mode === "transfer") {

        if (
            elements.transferWeight.value.trim() === "" ||
            !Number.isFinite(transferWeight) ||
            transferWeight < 0
        ) {

            return "Vui lòng nhập khối lượng sang xe hợp lệ.";
        }

        if (!Number.isSafeInteger(transferWeight)) {

            return "Khối lượng sang xe phải là số nguyên kg.";
        }

        if (transferWeight > weight) {

            return "Hàng sang xe không được lớn hơn tổng khối lượng.";
        }
    }


   
    const maximumMoney =
        weight *
        (
            CONFIG.LOADING_PRICE / 1000 +
            CONFIG.UNLOADING_PRICE / 1000
        );

    if (!Number.isSafeInteger(maximumMoney)) {

        return "Khối lượng quá lớn để tính toán chính xác.";
    }


    
    if (
        loadingNames.length === 0 &&
        unloadingNames.length === 0
    ) {

        return "Vui lòng thêm ít nhất một người bốc hàng.";
    }


   
    if (loadingNames.some(name => !name.trim())) {

        return "Vui lòng nhập đầy đủ tên người bốc lên.";
    }


    
    if (unloadingNames.some(name => !name.trim())) {

        return "Vui lòng nhập đầy đủ tên người bốc xuống.";
    }


    
    const normalizedLoading =
        loadingNames.map(normalizeName);

    const normalizedUnloading =
        unloadingNames.map(normalizeName);


   
    if (
        new Set(normalizedLoading).size !==
        normalizedLoading.length
    ) {

        return "Danh sách bốc lên có tên bị trùng.";
    }

    if (
        new Set(normalizedUnloading).size !==
        normalizedUnloading.length
    ) {

        return "Danh sách bốc xuống có tên bị trùng.";
    }

    return null;
}




function calculatePayment(data) {

    const {
        weight,
        transferWeight,
        loadingNames,
        unloadingNames
    } = data;


    
    const normalWeight =
        weight - transferWeight;


   
    const normalLoadingMoney = Math.round(
        normalWeight *
        (CONFIG.LOADING_PRICE / 1000)
    );


    const transferLoadingMoney = Math.round(
        transferWeight *
        (CONFIG.TRANSFER_PRICE / 1000)
    );


    
    const loadingMoney =
        loadingNames.length > 0

            ? normalLoadingMoney +
              transferLoadingMoney

            : 0;


    
    const unloadingMoney =
        unloadingNames.length > 0

            ? Math.round(
                weight *
                (CONFIG.UNLOADING_PRICE / 1000)
            )

            : 0;


   
    const workers = new Map();


   

    function distributeMoney(names, totalMoney, type) {

        if (names.length === 0) return;


       
        const baseMoney = Math.floor(
            totalMoney / names.length
        );


        
        const remainder =
            totalMoney % names.length;


        names.forEach((name, index) => {

            const key = normalizeName(name);


         
            const personalMoney =
                baseMoney +
                (index < remainder ? 1 : 0);


            
            if (!workers.has(key)) {

                workers.set(key, {

                    name: cleanName(name),

                    loading: 0,
                    unloading: 0,

                    didLoading: false,
                    didUnloading: false,

                    total: 0
                });
            }


            const worker = workers.get(key);


           
            if (type === "loading") {

                worker.loading += personalMoney;

                worker.didLoading = true;
            }


            
            if (type === "unloading") {

                worker.unloading += personalMoney;

                worker.didUnloading = true;
            }


            
            worker.total =
                worker.loading +
                worker.unloading;
        });
    }


   
    distributeMoney(
        loadingNames,
        loadingMoney,
        "loading"
    );


    distributeMoney(
        unloadingNames,
        unloadingMoney,
        "unloading"
    );


    
    const workerList = Array.from(
        workers.values()
    ).sort((a, b) => b.total - a.total);


    return {

        mode,

        weight,
        normalWeight,
        transferWeight,

        normalLoadingMoney,
        transferLoadingMoney,

        loadingMoney,
        unloadingMoney,

        totalMoney:
            loadingMoney + unloadingMoney,

        loadingCount:
            loadingNames.length,

        unloadingCount:
            unloadingNames.length,

        loadingAverage:
            loadingNames.length

                ? loadingMoney / loadingNames.length

                : 0,

        unloadingAverage:
            unloadingNames.length

                ? unloadingMoney / unloadingNames.length

                : 0,

        workers: workerList
    };
}




function updateOverview(result) {

    elements.totalMoney.textContent =
        formatMoney(result.totalMoney);

    elements.loadingMoney.textContent =
        formatMoney(result.loadingMoney);

    elements.unloadingMoney.textContent =
        formatMoney(result.unloadingMoney);

    elements.totalWeight.textContent =
        `${formatNumber(toTon(result.weight))} tấn`;

    elements.totalWorkers.textContent =
        `${result.workers.length} nhân công`;

    elements.loadingAverage.textContent =
        `≈ ${formatMoney(result.loadingAverage)} / người`;

    elements.unloadingAverage.textContent =
        `≈ ${formatMoney(result.unloadingAverage)} / người`;

    elements.paymentTotal.textContent =
        formatMoney(result.totalMoney);
}




function createResultCard(worker, totalMoney) {

    const item =
        document.createElement("article");

    item.className = "result-item";


    
    const main =
        document.createElement("div");

    main.className = "result-main";


    
    const avatar =
        document.createElement("div");

    avatar.className = "avatar";

    avatar.textContent =
        Array.from(worker.name)[0]
            .toLocaleUpperCase("vi-VN");


   
    const person =
        document.createElement("div");

    person.className = "result-person";


    const name =
        document.createElement("h4");

    name.textContent = worker.name;


    const description =
        document.createElement("p");


    if (worker.didLoading && worker.didUnloading) {

        description.textContent =
            "Bốc lên và bốc xuống";

    } else if (worker.didLoading) {

        description.textContent =
            "Chỉ bốc lên";

    } else {

        description.textContent =
            "Chỉ bốc xuống";
    }


    person.append(
        name,
        description
    );


   
    const amount =
        document.createElement("div");

    amount.className = "result-amount";

    amount.textContent =
        formatMoney(worker.total);


    main.append(
        avatar,
        person,
        amount
    );


   
    const breakdown =
        document.createElement("div");

    breakdown.className = "money-breakdown";


    function createBreakdown(label, value) {

        const box =
            document.createElement("div");

        box.className = "breakdown-item";


        const title =
            document.createElement("span");

        title.textContent = label;


        const money =
            document.createElement("strong");

        money.textContent = formatMoney(value);


        box.append(
            title,
            money
        );

        return box;
    }


    breakdown.append(

        createBreakdown(
            "↗ Bốc lên",
            worker.loading
        ),

        createBreakdown(
            "↘ Bốc xuống",
            worker.unloading
        )
    );


    
    const progressTrack =
        document.createElement("div");

    progressTrack.className = "progress-track";


    const progressBar =
        document.createElement("div");

    progressBar.className = "progress-bar";


    const percentage = totalMoney > 0

        ? worker.total / totalMoney * 100

        : 0;


    progressBar.style.width =
        `${percentage}%`;


    progressTrack.appendChild(progressBar);


    item.append(
        main,
        breakdown,
        progressTrack
    );

    return item;
}




function renderResults(result) {

    elements.resultList.replaceChildren();

    const fragment =
        document.createDocumentFragment();


    result.workers.forEach(worker => {

        const card = createResultCard(
            worker,
            result.totalMoney
        );

        fragment.appendChild(card);
    });


    elements.resultList.appendChild(fragment);
}




function renderCalculationDetails(result) {

    const lines = [];

    const totalTon =
        formatNumber(toTon(result.weight));


    lines.push(
        `Tổng khối lượng: ${totalTon} tấn`
    );

    lines.push("");


   
    if (result.loadingCount === 0) {

        lines.push(
            "Bốc lên: Không có nhân công."
        );

    } else if (result.mode === "transfer") {

        const normalTon =
            formatNumber(toTon(result.normalWeight));

        const transferTon =
            formatNumber(toTon(result.transferWeight));


        lines.push("BỐC LÊN — CÓ SANG XE");

        lines.push(
            `${normalTon} × ` +
            `${formatNumber(CONFIG.LOADING_PRICE)} = ` +
            formatMoney(result.normalLoadingMoney)
        );

        lines.push(
            `${transferTon} × ` +
            `${formatNumber(CONFIG.TRANSFER_PRICE)} = ` +
            formatMoney(result.transferLoadingMoney)
        );

        lines.push(
            `Tổng bốc lên: ${formatMoney(result.loadingMoney)}`
        );

        lines.push(
            `Chia ${result.loadingCount} người: ` +
            `≈ ${formatMoney(result.loadingAverage)}/người`
        );

    } else {

        lines.push("BỐC LÊN — BÌNH THƯỜNG");

        lines.push(
            `${totalTon} × ` +
            `${formatNumber(CONFIG.LOADING_PRICE)} = ` +
            formatMoney(result.loadingMoney)
        );

        lines.push(
            `Chia ${result.loadingCount} người: ` +
            `≈ ${formatMoney(result.loadingAverage)}/người`
        );
    }


    lines.push("");


   
    if (result.unloadingCount === 0) {

        lines.push(
            "Bốc xuống: Không có nhân công."
        );

    } else {

        lines.push("BỐC XUỐNG");

        lines.push(
            `${totalTon} × ` +
            `${formatNumber(CONFIG.UNLOADING_PRICE)} = ` +
            formatMoney(result.unloadingMoney)
        );

        lines.push(
            `Chia ${result.unloadingCount} người: ` +
            `≈ ${formatMoney(result.unloadingAverage)}/người`
        );
    }


    lines.push("");

    lines.push(
        "TỔNG TIỀN: " +
        formatMoney(result.totalMoney)
    );


    elements.calculationText.textContent =
        lines.join("\n");
}




function renderEmptyState(
    message = "Nhập thông tin chuyến hàng để bắt đầu."
) {

    currentResult = null;


    
    elements.totalMoney.textContent = "0 ₫";

    elements.loadingMoney.textContent = "0 ₫";

    elements.unloadingMoney.textContent = "0 ₫";

    elements.totalWeight.textContent = "0 tấn";

    elements.totalWorkers.textContent = "0 nhân công";

    elements.loadingAverage.textContent =
        "0 ₫ / người";

    elements.unloadingAverage.textContent =
        "0 ₫ / người";

    elements.paymentTotal.textContent = "0 ₫";


    elements.calculationText.textContent =
        "Nhập đầy đủ thông tin để xem cách tính.";


    
    elements.copyButton.disabled = true;


    
    elements.resultList.replaceChildren();


   
    const empty =
        document.createElement("div");

    empty.className = "empty-state";


    const icon =
        document.createElement("div");

    icon.className = "empty-icon";

    icon.textContent = "▤";


    const title =
        document.createElement("h4");

    title.textContent = "Chưa có kết quả";


    const description =
        document.createElement("p");

    description.textContent = message;


    empty.append(
        icon,
        title,
        description
    );


    elements.resultList.appendChild(empty);
}




function calculate(showNotification = false) {

    updateWeightInfo();


    
    const data = {

        weight:
            Number(elements.weight.value),

        transferWeight:
            mode === "transfer"

                ? Number(elements.transferWeight.value)

                : 0,

        loadingNames:
            getNames(elements.loadingNames),

        unloadingNames:
            getNames(elements.unloadingNames)
    };


    
    saveData();


    
    if (
        isEmptyForm() &&
        !showNotification
    ) {

        elements.errorMessage.classList.add(
            "hidden"
        );

        renderEmptyState();

        return;
    }


    
    const error = validateData(data);


    if (error) {

        
        if (showNotification) {

            elements.errorMessage.textContent =
                error;

            elements.errorMessage.classList.remove(
                "hidden"
            );

            showToast(
                error,
                "error"
            );

        } else {

            elements.errorMessage.classList.add(
                "hidden"
            );
        }


        renderEmptyState(error);

        return;
    }


    
    elements.errorMessage.classList.add(
        "hidden"
    );


   
    currentResult = calculatePayment(data);


    
    updateOverview(currentResult);

    renderResults(currentResult);

    renderCalculationDetails(currentResult);


   
    elements.copyButton.disabled = false;


   
    if (showNotification) {

        showToast(
            "Đã tính tiền công thành công!"
        );
    }
}



function saveData() {

    const data = {

        mode,

        weight:
            elements.weight.value,

        transferWeight:
            elements.transferWeight.value,

        loadingNames:
            getNames(elements.loadingNames),

        unloadingNames:
            getNames(elements.unloadingNames)
    };


    try {

        localStorage.setItem(

            CONFIG.STORAGE_KEY,

            JSON.stringify(data)
        );

    } catch (error) {

        console.warn(
            "Không thể lưu dữ liệu:",
            error
        );
    }
}



function loadData() {

    try {

        const saved = localStorage.getItem(
            CONFIG.STORAGE_KEY
        );


        if (saved) {

            const data = JSON.parse(saved);


            if (
                data &&

                Array.isArray(data.loadingNames) &&

                Array.isArray(data.unloadingNames) &&

                data.loadingNames.every(
                    name => typeof name === "string"
                ) &&

                data.unloadingNames.every(
                    name => typeof name === "string"
                )
            ) {

                return {

                    mode:
                        data.mode === "transfer"
                            ? "transfer"
                            : "normal",

                    weight:
                        data.weight ?? "",

                    transferWeight:
                        data.transferWeight ?? "",

                    loadingNames:
                        data.loadingNames.slice(
                            0,
                            CONFIG.MAX_WORKERS
                        ),

                    unloadingNames:
                        data.unloadingNames.slice(
                            0,
                            CONFIG.MAX_WORKERS
                        )
                };
            }
        }

    } catch (error) {

        console.warn(
            "Không thể đọc dữ liệu:",
            error
        );
    }


   
    return {

        ...DEFAULT_DATA,

        loadingNames: [],

        unloadingNames: []
    };
}



function applyData(data) {

    elements.weight.value =
        data.weight;

    elements.transferWeight.value =
        data.transferWeight;


    
    elements.loadingCount.value =
        data.loadingNames.length;

    elements.unloadingCount.value =
        data.unloadingNames.length;


    renderNameInputs(

        elements.loadingNames,

        data.loadingNames.length,

        data.loadingNames
    );


    renderNameInputs(

        elements.unloadingNames,

        data.unloadingNames.length,

        data.unloadingNames
    );


    setMode(
        data.mode,
        false
    );
}




function generateReport(result) {

    const lines = [];


    lines.push("BẢNG TIỀN BỐC HÀNG");


    lines.push(
        "Ngày: " +
        new Date().toLocaleDateString("vi-VN")
    );


    lines.push("-------------------------");


    lines.push(
        "Chế độ: " +

        (
            result.mode === "transfer"

                ? "Có sang xe"

                : "Bình thường"
        )
    );


    lines.push(
        `Tổng hàng: ${formatNumber(result.weight)} kg`
    );


  
    if (result.mode === "transfer") {

        lines.push(
            `Hàng sang xe: ` +
            `${formatNumber(result.transferWeight)} kg`
        );

        lines.push(
            `Hàng thường: ` +
            `${formatNumber(result.normalWeight)} kg`
        );
    }


    lines.push("");


    lines.push(
        `Bốc lên (${result.loadingCount} người): ` +
        formatMoney(result.loadingMoney)
    );

    lines.push(
        `Bốc xuống (${result.unloadingCount} người): ` +
        formatMoney(result.unloadingMoney)
    );


    lines.push("");

    lines.push("CHI TIẾT NHÂN CÔNG");


    result.workers.forEach((worker, index) => {

        lines.push("");

        lines.push(
            `${index + 1}. ${worker.name}`
        );

        lines.push(
            `   Bốc lên: ${formatMoney(worker.loading)}`
        );

        lines.push(
            `   Bốc xuống: ${formatMoney(worker.unloading)}`
        );

        lines.push(
            `   Tổng nhận: ${formatMoney(worker.total)}`
        );
    });


    lines.push("");

    lines.push("-------------------------");


    lines.push(
        `TỔNG THANH TOÁN: ${formatMoney(result.totalMoney)}`
    );


    return lines.join("\n");
}




async function copyReport() {

    if (!currentResult) {

        showToast(
            "Chưa có dữ liệu để sao chép.",
            "error"
        );

        return;
    }


    const text = generateReport(currentResult);


    
    try {

        if (
            navigator.clipboard &&
            window.isSecureContext
        ) {

            await navigator.clipboard.writeText(text);

            showToast(
                "Đã sao chép bảng thanh toán!"
            );

            return;
        }

    } catch (error) {

        console.warn(
            "Clipboard API không khả dụng:",
            error
        );
    }


   
    const textarea =
        document.createElement("textarea");


    textarea.value = text;

    textarea.style.position = "fixed";

    textarea.style.left = "-9999px";

    textarea.style.top = "0";


    document.body.appendChild(textarea);


    textarea.select();

    textarea.setSelectionRange(
        0,
        textarea.value.length
    );


    let success = false;


    try {

        success = document.execCommand("copy");

    } catch (error) {

        console.warn(
            "Sao chép thất bại:",
            error
        );

    } finally {

        textarea.remove();
    }


    if (success) {

        showToast(
            "Đã sao chép bảng thanh toán!"
        );

    } else {

        window.prompt(
            "Sao chép bảng thanh toán bên dưới:",
            text
        );
    }
}




function resetApplication() {

    const confirmed = window.confirm(

        "Tạo chuyến hàng mới? " +
        "Dữ liệu chuyến hiện tại sẽ bị xóa."
    );


    if (!confirmed) return;


    
    applyData({

        mode: "normal",

        weight: "",

        transferWeight: "",

        loadingNames: [],

        unloadingNames: []
    });


    currentResult = null;


    
    elements.errorMessage.classList.add(
        "hidden"
    );


  
    renderEmptyState(
        "Nhập thông tin chuyến hàng để bắt đầu."
    );


    updateWeightInfo();


   
    saveData();


    showToast(
        "Đã tạo chuyến hàng mới."
    );


  
    window.scrollTo({

        top: 0,

        behavior: "smooth"
    });


   
    elements.weight.focus({

        preventScroll: true
    });
}




function bindEvents() {


   

    document.querySelectorAll(".mode-button")
        .forEach(button => {

            button.addEventListener("click", () => {

                setMode(button.dataset.mode);
            });
        });


  

    elements.weight.addEventListener(

        "input",

        () => calculate()
    );


    elements.transferWeight.addEventListener(

        "input",

        () => calculate()
    );


 

    document.querySelectorAll(".counter button")
        .forEach(button => {

            button.addEventListener("click", () => {

                const target =
                    button.dataset.target;

                const input =
                    $(target);

                const step =
                    Number(button.dataset.step);


                input.value = clampCount(

                    Number(input.value) + step
                );


                updateWorkerCount(

                    target === "loadingCount"

                        ? "loading"

                        : "unloading"
                );
            });
        });


   

    elements.loadingCount.addEventListener(

        "change",

        () => updateWorkerCount("loading")
    );



    elements.unloadingCount.addEventListener(

        "change",

        () => updateWorkerCount("unloading")
    );



    elements.loadingNames.addEventListener(

        "input",

        () => calculate()
    );


    elements.unloadingNames.addEventListener(

        "input",

        () => calculate()
    );


    

    elements.calculateButton.addEventListener(

        "click",

        () => calculate(true)
    );




    elements.copyButton.addEventListener(

        "click",

        copyReport
    );


   

    elements.resetButton.addEventListener(

        "click",

        resetApplication
    );


   

    document.addEventListener("keydown", event => {

        if (
            event.key === "Enter" &&

            event.target.tagName === "INPUT" &&

            !event.isComposing
        ) {

            event.preventDefault();


            event.target.blur();


            calculate(true);
        }
    });
}




function init() {

    
    const data = loadData();


    
    applyData(data);


   
    bindEvents();


   
    calculate();


    console.log(
        "Bốc Hàng Pro 2.1 - Ready!"
    );
}



document.addEventListener(

    "DOMContentLoaded",

    init
);
