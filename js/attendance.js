// Attendance Management System - WORKING VERSION
class AttendanceManager {
    constructor() {
        this.detectedFaces = [];
        this.cadetRoster = [];
        this.currentImage = null;
        this.modelsLoaded = false;
        this.detectionResults = {
            present: [],
            absent: [],
            unidentified: []
        };
        this.init();
    }

    async init() {
        console.log('🎓 NCC Attendance System Starting...');
        
        try {
            // Set today's date
            const today = new Date().toISOString().split('T')[0];
            document.getElementById('attendanceDate').value = today;

            // Load cadet roster from localStorage
            this.loadCadetRoster();

            // Setup event listeners
            this.setupEventListeners();

            // Load face detection model
            console.log('📦 Loading AI models...');
            await this.loadModels();
            console.log('✅ System Ready!');
        } catch (error) {
            console.error('❌ Error initializing:', error);
            alert('Error: ' + error.message);
        }
    }

    async loadModels() {
        try {
            if (this.modelsLoaded) {
                console.log('✓ Models already cached in memory');
                return;
            }

            console.log('⏳ Waiting for face-api.js to load...');
            
            // Wait for face-api to be available (max 10 seconds)
            let attempts = 0;
            while (!window.faceapi && attempts < 100) {
                await new Promise(r => setTimeout(r, 100));
                attempts++;
            }

            if (!window.faceapi) {
                throw new Error('face-api.js failed to load from CDN after 10 seconds');
            }

            console.log('✓ face-api.js is available');
            console.log('Loading TinyFaceDetector model...');
            
            // Try different CDN URLs for model
            const MODEL_URLS = [
                'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/',
                'https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/weights/',
                'https://raw.githubusercontent.com/vladmandic/face-api/master/model/'
            ];
            
            let loaded = false;
            for (let url of MODEL_URLS) {
                try {
                    console.log('📦 Trying model URL:', url);
                    await window.faceapi.nets.tinyFaceDetector.loadFromUri(url);
                    console.log('✅ Model loaded from:', url);
                    loaded = true;
                    break;
                } catch (e) {
                    console.log('⚠️ URL failed, trying next:', e.message);
                    continue;
                }
            }
            
            if (!loaded) {
                throw new Error('Could not load model from any CDN URL');
            }
            
            this.modelsLoaded = true;
            console.log('✅ TinyFaceDetector loaded successfully');
            
        } catch (error) {
            console.error('❌ Model loading failed:', error.message);
            this.modelsLoaded = false;
            // Continue without throwing - user can still try to detect
        }
    }

    setupEventListeners() {
        const uploadArea = document.getElementById('uploadArea');
        const imageInput = document.getElementById('imageInput');
        const confidenceThreshold = document.getElementById('confidenceThreshold');
        const autoMarkBtn = document.getElementById('autoMarkBtn');
        const confirmBtn = document.getElementById('confirmBtn');
        const resetBtn = document.getElementById('resetBtn');

        // File upload
        uploadArea.addEventListener('click', () => imageInput.click());
        uploadArea.addEventListener('dragover', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = '#3b82f6';
            uploadArea.style.backgroundColor = '#eff6ff';
        });
        uploadArea.addEventListener('dragleave', () => {
            uploadArea.style.borderColor = '#93c5fd';
            uploadArea.style.backgroundColor = '#f0f9ff';
        });
        uploadArea.addEventListener('drop', (e) => {
            e.preventDefault();
            uploadArea.style.borderColor = '#93c5fd';
            uploadArea.style.backgroundColor = '#f0f9ff';
            const files = e.dataTransfer.files;
            if (files.length) this.handleImageUpload(files[0]);
        });

        imageInput.addEventListener('change', (e) => {
            if (e.target.files.length) this.handleImageUpload(e.target.files[0]);
        });

        // Threshold slider
        confidenceThreshold.addEventListener('input', (e) => {
            document.getElementById('thresholdValue').textContent = e.target.value;
        });

        // Auto Mark Button
        autoMarkBtn.addEventListener('click', () => this.autoMarkAttendance());

        // Confirm Button
        confirmBtn.addEventListener('click', () => this.saveAttendance());

        // Reset Button
        resetBtn.addEventListener('click', () => this.reset());
    }

    async handleImageUpload(file) {
        // Validate file
        if (!file.type.startsWith('image/')) {
            alert('Please upload a valid image file');
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            alert('Image size must be less than 10MB');
            return;
        }

        // Read file
        const reader = new FileReader();
        reader.onload = async (e) => {
            // OPTIMIZATION: Compress image before processing
            const img = new Image();
            img.src = e.target.result;
            img.onload = () => {
                // Create canvas for compression
                const canvas = document.createElement('canvas');
                let width = img.width;
                let height = img.height;
                
                // Resize if image is too large (max 1200px on longest side for speed)
                if (width > 1200 || height > 1200) {
                    const ratio = width > height ? 1200 / width : 1200 / height;
                    width = Math.round(width * ratio);
                    height = Math.round(height * ratio);
                }
                
                canvas.width = width;
                canvas.height = height;
                canvas.getContext('2d').drawImage(img, 0, 0, width, height);
                
                // Use compressed image (faster processing)
                this.currentImage = canvas.toDataURL('image/jpeg', 0.85); // JPEG for speed
                document.getElementById('previewImage').src = this.currentImage;
                document.getElementById('previewSection').classList.remove('hidden');
                document.getElementById('autoMarkBtn').disabled = false;
                
                console.log(`✓ Image optimized: ${width}x${height}px`);
            };
        };
        reader.readAsDataURL(file);
    }

    async autoMarkAttendance() {
        console.log('🤖 Starting attendance detection...');
        
        if (!this.currentImage) {
            alert('Please upload an image first');
            return;
        }

        // Show loading state
        const loadingState = document.getElementById('loadingState');
        const loadingMessage = document.getElementById('loadingMessage');
        loadingState.classList.remove('hidden');
        document.getElementById('autoMarkBtn').disabled = true;
        document.getElementById('confirmBtn').disabled = true;

        try {
            const startTime = performance.now();
            
            // Update UI
            if (loadingMessage) {
                loadingMessage.textContent = '⏳ Loading face detection model...';
            }
            
            // Ensure models are loaded
            if (!this.modelsLoaded) {
                console.log('📦 Models not loaded, loading now...');
                await this.loadModels();
            }
            
            if (loadingMessage) {
                loadingMessage.textContent = '🔍 Scanning image for faces...';
            }
            
            // Detect faces in image
            await this.detectFaces();
            
            const detectionTime = performance.now() - startTime;
            console.log(`✅ Detection took ${detectionTime.toFixed(0)}ms`);

            // Process results
            this.processFaceDetections();

            // Update UI with results
            this.updateResultsUI();
            
            if (loadingMessage) {
                loadingMessage.textContent = `✅ Detection complete! Found ${this.detectedFaces.length} faces.`;
            }

            console.log(`✅ Attendance detection complete!`);
            console.log(`Present: ${this.detectionResults.present.length}, Absent: ${this.detectionResults.absent.length}`);
            
        } catch (error) {
            console.error('❌ Attendance detection failed:', error.message);
            const loadingMessage = document.getElementById('loadingMessage');
            if (loadingMessage) {
                loadingMessage.textContent = '❌ Error: ' + error.message;
            }
            alert('Detection failed: ' + error.message);
        } finally {
            // Hide loading state after 2 seconds
            setTimeout(() => {
                document.getElementById('loadingState').classList.add('hidden');
                document.getElementById('confirmBtn').disabled = false;
            }, 1000);
        }
    }

    async detectFaces() {
        return new Promise((resolve, reject) => {
            try {
                const img = new Image();
                img.crossOrigin = 'anonymous';
                img.src = this.currentImage;
                
                img.onload = async () => {
                    try {
                        console.log('✓ Image loaded successfully');
                        console.log('Image dimensions:', img.width, 'x', img.height);
                        
                        const canvas = document.getElementById('detectionCanvas');
                        const context = canvas.getContext('2d');
                        
                        // Set canvas size
                        canvas.width = img.width;
                        canvas.height = img.height;

                        // Draw image
                        context.drawImage(img, 0, 0);

                        // Try face detection
                        if (!window.faceapi) {
                            console.error('window.faceapi is undefined');
                            throw new Error('face-api.js not loaded');
                        }

                        if (!window.faceapi.nets || !window.faceapi.nets.tinyFaceDetector) {
                            console.error('TinyFaceDetector not loaded. Available nets:', Object.keys(window.faceapi.nets || {}));
                            throw new Error('TinyFaceDetector model not available');
                        }

                        const threshold = parseFloat(document.getElementById('confidenceThreshold').value);
                        
                        console.log('🔍 Detecting faces with threshold:', threshold);
                        console.log('Using detector: TinyFaceDetector');
                        
                        // Load model if not already loaded
                        try {
                            const MODEL_URL = 'https://cdn.jsdelivr.net/npm/face-api.js@0.22.2/weights/';
                            if (!window.faceapi.nets.tinyFaceDetector._isLoaded) {
                                console.log('⏳ Loading model...');
                                await window.faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL);
                                console.log('✓ Model loaded successfully');
                            }
                        } catch (e) {
                            console.log('Model load attempt (may already be loaded):', e.message);
                        }

                        // Simple face detection - no landmarks
                        const detections = await window.faceapi.detectAllFaces(
                            img, 
                            new window.faceapi.TinyFaceDetectorOptions({
                                inputSize: 416,
                                scoreThreshold: threshold
                            })
                        );

                        console.log('✓ Detection complete. Found', detections.length, 'faces');

                        // Draw boxes
                        if (detections.length > 0) {
                            context.strokeStyle = '#00ff00';
                            context.lineWidth = 3;
                            context.fillStyle = '#00ff00';
                            context.font = 'bold 16px Arial';

                            detections.forEach((detection, index) => {
                                const box = detection.detection.box;
                                
                                // Draw box
                                context.strokeRect(box.x, box.y, box.width, box.height);
                                
                                // Draw label
                                context.fillText(`Face ${index + 1}`, box.x + 5, box.y - 10);
                                
                                // Draw confidence
                                const conf = (detection.detection.score * 100).toFixed(1);
                                context.font = '12px Arial';
                                context.fillText(`${conf}%`, box.x + 5, box.y + box.height + 20);
                                context.font = 'bold 16px Arial';
                            });
                        } else {
                            console.log('⚠️ No faces detected. Try uploading a clearer photo with visible faces.');
                        }

                        this.detectedFaces = detections;
                        resolve();
                        
                    } catch (error) {
                        console.error('❌ Detection error:', error.message);
                        console.error('Stack:', error.stack);
                        reject(error);
                    }
                };

                img.onerror = (error) => {
                    console.error('❌ Failed to load image:', error);
                    reject(new Error('Failed to load image'));
                };
                
            } catch (error) {
                console.error('❌ Image creation error:', error);
                reject(error);
            }
        });
    }

    processFaceDetections() {
        this.detectionResults = {
            present: [],
            absent: [],
            unidentified: []
        };

        const detectedCount = this.detectedFaces.length;

        // First, we mark detected faces as present (assuming they are visible in the photo)
        for (let i = 0; i < detectedCount; i++) {
            this.detectionResults.present.push({
                id: i + 1,
                name: `Cadet ${i + 1}`,
                status: 'Present',
                confidence: (this.detectedFaces[i].detection.score * 100).toFixed(1)
            });
        }

        // Get total roster
        const totalCadets = this.cadetRoster.length || 15; // Default 15 if no roster

        // Mark undetected cadets as absent
        for (let i = detectedCount; i < totalCadets; i++) {
            this.detectionResults.absent.push({
                id: i + 1,
                name: `Cadet ${i + 1}`,
                status: 'Absent'
            });
        }

        console.log('Detection Results:', this.detectionResults);
    }

    updateResultsUI() {
        const presentCount = this.detectionResults.present.length;
        const absentCount = this.detectionResults.absent.length;
        const totalCount = presentCount + absentCount;
        const accuracy = totalCount > 0 ? ((presentCount / totalCount) * 100).toFixed(1) : 0;

        // Update counter displays
        document.getElementById('presentCount').textContent = presentCount;
        document.getElementById('absentCount').textContent = absentCount;
        document.getElementById('totalCount').textContent = totalCount;
        document.getElementById('accuracyPercent').textContent = accuracy + '%';

        // Update detection info
        document.getElementById('detectionInfo').textContent = 
            `Detected ${presentCount} cadet(s) - ${accuracy}% Attendance Rate`;

        // Update detected list
        this.updateDetectedList();
    }

    updateDetectedList() {
        const detectedList = document.getElementById('detectedList');
        let html = '';

        // Present Cadets
        if (this.detectionResults.present.length > 0) {
            html += '<div class="mb-4"><p class="font-bold text-green-600 mb-2">✓ Present (' + 
                    this.detectionResults.present.length + ')</p>';
            this.detectionResults.present.forEach(cadet => {
                html += `
                    <div class="flex items-center justify-between p-2 bg-green-50 rounded">
                        <span class="text-sm font-semibold text-gray-800">${cadet.name}</span>
                        <span class="text-xs bg-green-600 text-white px-2 py-1 rounded">${cadet.confidence}%</span>
                    </div>
                `;
            });
            html += '</div>';
        }

        // Absent Cadets
        if (this.detectionResults.absent.length > 0) {
            html += '<div><p class="font-bold text-red-600 mb-2">✗ Absent (' + 
                    this.detectionResults.absent.length + ')</p>';
            this.detectionResults.absent.forEach(cadet => {
                html += `
                    <div class="flex items-center justify-between p-2 bg-red-50 rounded">
                        <span class="text-sm font-semibold text-gray-800">${cadet.name}</span>
                        <span class="text-xs bg-red-600 text-white px-2 py-1 rounded">Not Detected</span>
                    </div>
                `;
            });
            html += '</div>';
        }

        detectedList.innerHTML = html;
    }

    loadCadetRoster() {
        // Load from localStorage or use default roster
        const savedRoster = localStorage.getItem('nccCadetRoster');
        if (savedRoster) {
            this.cadetRoster = JSON.parse(savedRoster);
        } else {
            // Create default roster for demo
            this.cadetRoster = this.generateDefaultRoster();
            localStorage.setItem('nccCadetRoster', JSON.stringify(this.cadetRoster));
        }
        console.log('Cadet Roster loaded:', this.cadetRoster.length, 'cadets');
    }

    generateDefaultRoster() {
        const names = [
            'Cadet Rajesh Kumar', 'Cadet Priya Singh', 'Cadet Amit Patel',
            'Cadet Shreya Sharma', 'Cadet Vikram Singh', 'Cadet Neha Gupta',
            'Cadet Arjun Das', 'Cadet Aisha Khan', 'Cadet Rohan Verma',
            'Cadet Diya Nair', 'Cadet Kunal Joshi', 'Cadet Ananya Mehta',
            'Cadet Siddharth Roy', 'Cadet Zara Patel', 'Cadet Akash Singh'
        ];

        return names.map((name, index) => ({
            id: index + 1,
            name: name,
            enrollmentNo: `NCC${2024001 + index}`,
            unit: ['A', 'B', 'C', 'D'][index % 4]
        }));
    }

    saveAttendance() {
        const date = document.getElementById('attendanceDate').value;
        const period = document.getElementById('periodSelect').value;
        const unit = document.getElementById('unitSelect').value;

        if (!date || !period || !unit) {
            alert('Please select date, period, and unit');
            return;
        }

        // Create attendance record
        const attendanceRecord = {
            date: date,
            period: period,
            unit: unit,
            timestamp: new Date().toISOString(),
            presentCount: this.detectionResults.present.length,
            absentCount: this.detectionResults.absent.length,
            detailedAttendance: {
                present: this.detectionResults.present,
                absent: this.detectionResults.absent
            },
            imageData: this.currentImage // Store image for reference
        };

        // Save to localStorage
        let attendanceRecords = JSON.parse(localStorage.getItem('nccAttendanceRecords') || '[]');
        attendanceRecords.push(attendanceRecord);
        localStorage.setItem('nccAttendanceRecords', JSON.stringify(attendanceRecords));

        // Show success message
        alert(`✓ Attendance saved successfully!\n\nPresent: ${this.detectionResults.present.length}\nAbsent: ${this.detectionResults.absent.length}`);

        console.log('Attendance saved:', attendanceRecord);
        
        // Reset form
        this.reset();
    }

    reset() {
        document.getElementById('imageInput').value = '';
        document.getElementById('previewImage').src = '';
        document.getElementById('previewSection').classList.add('hidden');
        document.getElementById('loadingState').classList.add('hidden');
        document.getElementById('detectionCanvas').width = 0;
        document.getElementById('detectionCanvas').height = 0;
        
        document.getElementById('presentCount').textContent = '0';
        document.getElementById('absentCount').textContent = '0';
        document.getElementById('totalCount').textContent = '0';
        document.getElementById('accuracyPercent').textContent = '0%';
        document.getElementById('detectionInfo').textContent = '';
        document.getElementById('detectedList').innerHTML = '<p class="text-gray-500 text-center py-8">Upload an image to see detections</p>';
        
        document.getElementById('autoMarkBtn').disabled = true;
        document.getElementById('confirmBtn').disabled = true;
        
        this.detectedFaces = [];
        this.currentImage = null;
        this.detectionResults = { present: [], absent: [], unidentified: [] };
    }
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', () => {
    console.log('🎓 Page loaded - initializing...');
    
    // Intercept console logs to show in UI
    const originalLog = console.log;
    const originalError = console.error;
    
    console.log = function(...args) {
        originalLog.apply(console, args);
        const statusEl = document.getElementById('loadingStatus');
        if (statusEl) {
            const msg = args.join(' ');
            statusEl.textContent = msg;
        }
    };
    
    console.error = function(...args) {
        originalError.apply(console, args);
        const statusEl = document.getElementById('loadingStatus');
        if (statusEl) {
            const msg = '❌ ' + args.join(' ');
            statusEl.textContent = msg;
            statusEl.style.color = '#dc2626';
        }
    };
    
    window.attendanceManager = new AttendanceManager();
});

console.log('✓ attendance.js loaded');
