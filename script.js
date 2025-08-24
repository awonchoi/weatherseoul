// 서울시 구별 격자 좌표 정의
const districtCoordinates = {
    '강남구': { nx: 61, ny: 126 },
    '강동구': { nx: 62, ny: 126 },
    '강북구': { nx: 60, ny: 128 },
    '강서구': { nx: 58, ny: 125 },
    '관악구': { nx: 59, ny: 125 },
    '광진구': { nx: 62, ny: 126 },
    '구로구': { nx: 58, ny: 125 },
    '금천구': { nx: 59, ny: 124 },
    '노원구': { nx: 61, ny: 129 },
    '도봉구': { nx: 61, ny: 129 },
    '동대문구': { nx: 61, ny: 127 },
    '동작구': { nx: 59, ny: 125 },
    '마포구': { nx: 59, ny: 127 },
    '서대문구': { nx: 59, ny: 127 },
    '서초구': { nx: 61, ny: 125 },
    '성동구': { nx: 61, ny: 126 },
    '성북구': { nx: 60, ny: 127 },
    '송파구': { nx: 62, ny: 126 },
    '양천구': { nx: 58, ny: 126 },
    '영등포구': { nx: 58, ny: 126 },
    '용산구': { nx: 60, ny: 126 },
    '은평구': { nx: 59, ny: 127 },
    '종로구': { nx: 60, ny: 127 },
    '중구': { nx: 60, ny: 127 },
    '중랑구': { nx: 62, ny: 128 }
};

// API 설정
const API_KEY = 'sR0KfEACBNf7CjxxwmJ6%2BcoyBZZuWnougiaNln2%2BxRIIqYvli3Lr369NcIPDWDSyCSSSlhUDDeUMMTy%2FwSxJuA%3D%3D';
const BASE_URL = 'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getVilageFcst';

// DOM 요소들
const districtSelect = document.getElementById('district-select');
const getWeatherBtn = document.getElementById('get-weather-btn');
const weatherDisplay = document.getElementById('weather-display');
const loading = document.getElementById('loading');
const errorMessage = document.getElementById('error-message');
const errorText = document.getElementById('error-text');

// 현재 시간을 기상청 API 형식에 맞게 변환
function getCurrentDateTime() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hour = String(now.getHours()).padStart(2, '0');
    const minute = String(now.getMinutes()).padStart(2, '0');
    
    return {
        date: `${year}${month}${day}`,
        time: `${hour}${minute}`,
        displayTime: `${year}년 ${month}월 ${day}일 ${hour}:${minute}`
    };
}

// 기상청 API 호출
async function fetchWeatherData(district) {
    const coords = districtCoordinates[district];
    if (!coords) {
        throw new Error('해당 구의 좌표 정보를 찾을 수 없습니다.');
    }

    const dateTime = getCurrentDateTime();
    
    // 기상청 API는 매일 02시, 05시, 08시, 11시, 14시, 17시, 20시, 23시에 발표
    // 현재 시간에 맞는 가장 최근 발표 시간을 찾기
    const currentHour = parseInt(dateTime.time.substring(0, 2));
    const apiHours = [2, 5, 8, 11, 14, 17, 20, 23];
    
    let baseDate = dateTime.date;
    let baseHour = apiHours[apiHours.length - 1]; // 기본값: 전날 23시
    
    // 현재 시간보다 작거나 같은 가장 최근 발표 시간 찾기
    for (let i = apiHours.length - 1; i >= 0; i--) {
        if (currentHour >= apiHours[i]) {
            baseHour = apiHours[i];
            break;
        }
    }
    
    // 만약 현재 시간이 02시보다 이전이면 전날 23시 데이터 사용
    if (currentHour < 2) {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const year = yesterday.getFullYear();
        const month = String(yesterday.getMonth() + 1).padStart(2, '0');
        const day = String(yesterday.getDate()).padStart(2, '0');
        baseDate = `${year}${month}${day}`;
        baseHour = 23;
    }
    
    const baseTimeStr = String(baseHour).padStart(2, '0') + '00';
    
    const url = `${BASE_URL}?serviceKey=${API_KEY}&pageNo=1&numOfRows=1000&dataType=JSON&base_date=${baseDate}&base_time=${baseTimeStr}&nx=${coords.nx}&ny=${coords.ny}`;
    
    console.log('API 호출 URL:', url); // 디버깅용
    
    try {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data.response.header.resultCode !== '00') {
            throw new Error(data.response.header.resultMsg || 'API 호출에 실패했습니다.');
        }
        
        // 데이터가 없는 경우 처리
        if (!data.response.body.items || !data.response.body.items.item) {
            throw new Error('현재 시간에 해당하는 날씨 데이터가 없습니다. 잠시 후 다시 시도해주세요.');
        }
        
        return data.response.body.items.item;
    } catch (error) {
        console.error('API 호출 오류:', error);
        throw new Error('날씨 정보를 가져오는데 실패했습니다. 잠시 후 다시 시도해주세요.');
    }
}

// 날씨 데이터 파싱
function parseWeatherData(items) {
    const weatherData = {
        temperature: null,
        humidity: null,
        weatherStatus: null,
        windSpeed: null,
        windDirection: null
    };
    
    // 현재 시간 기준으로 가장 가까운 예보 데이터 찾기
    const currentTime = getCurrentDateTime();
    const currentHour = parseInt(currentTime.time.substring(0, 2));
    
    // 현재 시간에 가장 가까운 예보 시간 찾기 (3시간 단위)
    let targetHour = Math.floor(currentHour / 3) * 3;
    if (targetHour === 0) targetHour = 24; // 00시는 24시로 처리
    
    const targetTime = String(targetHour).padStart(2, '0') + '00';
    
    console.log('현재 시간:', currentTime.time, '목표 시간:', targetTime); // 디버깅용
    
    items.forEach(item => {
        if (item.fcstTime === targetTime) {
            switch (item.category) {
                case 'TMP': // 기온
                    weatherData.temperature = parseFloat(item.fcstValue);
                    break;
                case 'REH': // 습도
                    weatherData.humidity = parseInt(item.fcstValue);
                    break;
                case 'SKY': // 하늘상태
                    weatherData.weatherStatus = getWeatherStatus(item.fcstValue);
                    break;
                case 'WSD': // 풍속
                    weatherData.windSpeed = parseFloat(item.fcstValue);
                    break;
                case 'VEC': // 풍향
                    weatherData.windDirection = getWindDirection(item.fcstValue);
                    break;
            }
        }
    });
    
    // 데이터가 없는 경우 다음 시간대 데이터 시도
    if (!weatherData.temperature && !weatherData.humidity) {
        console.log('현재 시간 데이터 없음, 다음 시간대 시도...'); // 디버깅용
        const nextTargetHour = targetHour + 3;
        const nextTargetTime = String(nextTargetHour).padStart(2, '0') + '00';
        
        items.forEach(item => {
            if (item.fcstTime === nextTargetTime) {
                switch (item.category) {
                    case 'TMP': // 기온
                        weatherData.temperature = parseFloat(item.fcstValue);
                        break;
                    case 'REH': // 습도
                        weatherData.humidity = parseInt(item.fcstValue);
                        break;
                    case 'SKY': // 하늘상태
                        weatherData.weatherStatus = getWeatherStatus(item.fcstValue);
                        break;
                    case 'WSD': // 풍속
                        weatherData.windSpeed = parseFloat(item.fcstValue);
                        break;
                    case 'VEC': // 풍향
                        weatherData.windDirection = getWindDirection(item.fcstValue);
                        break;
                }
            }
        });
    }
    
    return weatherData;
}

// 하늘상태 코드를 텍스트로 변환
function getWeatherStatus(skyCode) {
    const skyStatus = {
        '1': '맑음',
        '3': '구름많음',
        '4': '흐림'
    };
    return skyStatus[skyCode] || '알 수 없음';
}

// 풍향 코드를 방향으로 변환
function getWindDirection(vecCode) {
    const directions = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
    const index = Math.round(parseInt(vecCode) / 45) % 8;
    return directions[index] || '알 수 없음';
}

// 날씨 정보 표시
function displayWeather(district, weatherData) {
    const dateTime = getCurrentDateTime();
    
    const weatherHTML = `
        <div class="weather-card">
            <div class="location-info">
                <h2>${district}</h2>
                <p class="current-time">${dateTime.displayTime}</p>
            </div>
            
            <div class="weather-main">
                <div class="weather-item temperature">
                    <i class="fas fa-thermometer-half"></i>
                    <h3>기온</h3>
                    <div class="value">${weatherData.temperature !== null ? weatherData.temperature : 'N/A'}<span class="unit">°C</span></div>
                </div>
                
                <div class="weather-item humidity">
                    <i class="fas fa-tint"></i>
                    <h3>습도</h3>
                    <div class="value">${weatherData.humidity !== null ? weatherData.humidity : 'N/A'}<span class="unit">%</span></div>
                </div>
                
                <div class="weather-item weather-status">
                    <i class="fas fa-cloud"></i>
                    <h3>날씨</h3>
                    <div class="value">${weatherData.weatherStatus || 'N/A'}</div>
                </div>
                
                <div class="weather-item wind">
                    <i class="fas fa-wind"></i>
                    <h3>바람</h3>
                    <div class="value">${weatherData.windSpeed !== null ? weatherData.windSpeed : 'N/A'}<span class="unit">m/s</span></div>
                    <div style="font-size: 0.9rem; color: #666; margin-top: 5px;">
                        ${weatherData.windDirection || ''}
                    </div>
                </div>
            </div>
        </div>
    `;
    
    weatherDisplay.innerHTML = weatherHTML;
}

// 에러 메시지 표시
function showError(message) {
    errorText.textContent = message;
    errorMessage.style.display = 'block';
    weatherDisplay.innerHTML = `
        <div class="weather-placeholder">
            <i class="fas fa-exclamation-triangle"></i>
            <p>날씨 정보를 불러올 수 없습니다</p>
            <p style="font-size: 0.9rem; margin-top: 10px; color: #999;">
                기상청 API 서비스 상태를 확인하거나 잠시 후 다시 시도해주세요.
            </p>
        </div>
    `;
}

// 로딩 상태 표시
function showLoading() {
    loading.style.display = 'block';
    errorMessage.style.display = 'none';
    weatherDisplay.innerHTML = '';
}

// 로딩 상태 숨기기
function hideLoading() {
    loading.style.display = 'none';
}

// 날씨 조회 함수
async function getWeather() {
    const selectedDistrict = districtSelect.value;
    
    if (!selectedDistrict) {
        showError('구를 선택해주세요.');
        return;
    }
    
    showLoading();
    
    try {
        const weatherItems = await fetchWeatherData(selectedDistrict);
        const weatherData = parseWeatherData(weatherItems);
        displayWeather(selectedDistrict, weatherData);
    } catch (error) {
        showError(error.message);
    } finally {
        hideLoading();
    }
}

// 이벤트 리스너 등록
getWeatherBtn.addEventListener('click', getWeather);

// Enter 키로도 조회 가능하도록
districtSelect.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
        getWeather();
    }
});

// 페이지 로드 시 초기 상태 설정
document.addEventListener('DOMContentLoaded', () => {
    // 현재 시간 표시 업데이트
    setInterval(() => {
        const currentTimeElement = document.querySelector('.current-time');
        if (currentTimeElement) {
            const dateTime = getCurrentDateTime();
            currentTimeElement.textContent = dateTime.displayTime;
        }
    }, 60000); // 1분마다 업데이트
});
