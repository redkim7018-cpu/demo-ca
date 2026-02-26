import { useState, useRef, useEffect } from 'react';
import './Wheel.css';
import axios from "axios";

// ⭐️ [가정] 백엔드 API에서 받아온 돌림판 섹션 데이터
// DB의 item 테이블 정보를 바탕으로 구성합니다.
const HARDCODED_WHEEL_SECTIONS = [
    { label: '물풍선 10개', color: '#A7D9FF', itemId: 1, quantity: 10, probability: 10 },
    { label: '바늘 3개', color: '#4A90E2', itemId: 2, quantity: 3, probability: 15 },
    { label: '스피드업 2개', color: '#A7D9FF', itemId: 4, quantity: 2, probability: 15 },
    { label: '바늘 1개', color: '#4A90E2', itemId: 2, quantity: 1, probability: 25 },
    { label: '물풍선 5개', color: '#A7D9FF', itemId: 1, quantity: 5, probability: 20 },
    { label: '쉴드 1개', color: '#4A90E2', itemId: 3, quantity: 1, probability: 15 },
];

const sectionCount = HARDCODED_WHEEL_SECTIONS.length; //전체 섹션 개수
const sliceAngle = 360 / sectionCount; // 섹션 하나의 각도

// 휠 전체를 섹션의 중앙에 맞추기 위한 초기 보정 각도
const initialOffset = -sliceAngle / 2;

const Wheel = ({ username }) => {

    const [remainingSpins, setRemainingSpins] = useState(0);
    const [attendanceDays, setAttendanceDays] = useState(0);
    const [rotation, setRotation] = useState(0);
    const [isSpinning, setIsSpinning] = useState(false);
    const [result, setResult] = useState('돌림판을 돌려보세요!');

    const userIdRef = useRef(null);

    // 컴포넌트 로드 시, 남은 횟수 가져오기
    useEffect(() => {

        async function fetchInfo() {

            // ID 가져오기
            const resId = await axios.get(`/db/players?nickname=${username}`);
            const playerId = resId.data.id;
            userIdRef.current = playerId;

            axios.get(`/db/players/${playerId}/login_timestamps`).then(res => {
                const timestamps = (res["data"]["login_timestamps"]);
                const uniqueDates = new Set();
                if (timestamps) {
                    timestamps.forEach(item => {
                        const dateString = item.time.split('T')[0];
                        uniqueDates.add(dateString);
                    });
                }
                const attendanceCount = uniqueDates.size; // 출석 일수 개수
                setAttendanceDays(attendanceCount);

                axios.get(`/db/players/${playerId}/spins`).then(res => {
                    setRemainingSpins(Number(res["data"]["count"]));
                });
            });
        }
        fetchInfo();
    }, []);

    const handleSpin = () => {
        // 남은 횟수 확인
        if (isSpinning || remainingSpins <= 0) {
            setResult("남은 기회가 없습니다! 승리하고 기회를 얻으세요.");
            return;
        }

        setIsSpinning(true);
        setResult('돌아가는 중...');

        // 1. 무작위 회전 각도 계산
        const minRotations = 5;
        const baseRotation = 360 * minRotations;
        const randomExtraAngle = Math.floor(Math.random() * 360);
        const newRotation = rotation + baseRotation + randomExtraAngle;
        setRotation(newRotation);

        // 2. 결과 값 계산 (정확한 인덱스 계산 로직 적용)

        // 1단계: 멈춘 각도에 초기 오프셋을 반영하여 보정된 최종 각도를 구합니다.
        const correctedRotation = newRotation + initialOffset;

        // 2단계: 360도로 나눈 나머지로 포인터 기준 최종 각도를 구합니다.
        let finalAngle = correctedRotation % 360 - 60;

        // 3단계: 각도가 음수인 경우 양수로 변환합니다.
        if (finalAngle < 0) {
            finalAngle += 360;
        }

        // 4단계: 시계 반대 방향(배열 인덱스 순서)으로 변환합니다.
        const normalizedAngle = (360 - finalAngle) % 360;

        // 5단계: 인덱스 계산
        let finalIndex = Math.floor(normalizedAngle / sliceAngle);

        // 6단계: 인덱스 유효성 검사
        if (finalIndex === sectionCount) {
            finalIndex = 0;
        }

        const winningSection = HARDCODED_WHEEL_SECTIONS[finalIndex];

        // 3. 애니메이션 종료 후 결과 처리
        setTimeout(async () => {
            try {
                const wonItemId = winningSection.itemId;
                const wonQuantity = winningSection.quantity;

                setRemainingSpins(prev => prev - 1); // 상태 업데이트
                axios.put(`/db/players/${userIdRef.current}/spins`, { count: remainingSpins - 1 })
                setResult(`축하합니다! ${winningSection.label} 획득!`);
                axios.post(`/db/players/${userIdRef.current}/purchase`, { item_id: wonItemId, quantity: wonQuantity })
            } catch (error) {
                setResult('❌ 오류: 아이템 저장에 실패했습니다.');
            } finally {
                setIsSpinning(false);
            }
        }, 5000); // CSS transition 시간과 동일하게 설정
    };

    return (
        <div className="wheel-wrapper">
            <div className="wheel-container">
                <div className="pointer"></div>
                <div
                    className="spinning-wheel"
                    style={{
                        // 초기 오프셋을 rotation에 더해서 적용
                        '--rotation': `${rotation + initialOffset}deg`,
                        '--section-count': sectionCount
                    }}
                >
                    {HARDCODED_WHEEL_SECTIONS.map((section, index) => (
                        <div
                            key={index}
                            className="wheel-slice"
                            style={{
                                '--i': index,
                                '--slice-angle': sliceAngle + 'deg',
                                '--slice-bg': section.color,
                                '--offset': `${index * sliceAngle}deg`
                            }}
                        >
                            <span className="slice-label">{section.label}</span>
                        </div>
                    ))}
                </div>
                {/* 버튼 및 횟수 표시 */}
                <p className="remaining-spins-text">남은 기회: {remainingSpins}회</p>
                <button
                    onClick={handleSpin}
                    disabled={isSpinning || remainingSpins <= 0}
                    className="spin-button"
                >
                    {isSpinning ? '회전 중...' : '돌리기'}
                </button>
                <p className="result-text">{result}</p>
            </div>
        </div>
    );
};

export default Wheel;