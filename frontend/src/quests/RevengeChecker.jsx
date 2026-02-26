import { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import './RevengeChecker.css';


// --- START: Merged Logic and Component from RevengeChecker.jsx ---

/**
 * 킬(A -> B) 로그를 데스(X -> A) 로그와 비교하여 복수 상태를 계산합니다.
 * 이 로직은 전적으로 클라이언트(브라우저) 측에서 실행됩니다.
 * @param {Array<Object>} killsMade - 검색된 사용자(A)가 킬러인 기록입니다.
 * @param {Array<Object>} deathsSuffered - 검색된 사용자(A)가 피해자인 기록입니다.
 * @returns {Array<Object>} - 'is_revenged' 불리언 값이 추가된 원래 킬 로그 배열입니다.
 */
const calculateRevengeStatus = (killsMade, deathsSuffered) => {
    if (!killsMade || !deathsSuffered) return [];

    return killsMade.map(kill => {
        // 현재 사용자(A)가 처치한 상대 (B)
        const originalVictim = kill.dead_id || kill.death_id; 
        const killTime = new Date(kill.kill_time); // T1: A가 B를 처치한 시각

        // 원래 피해자(B)가 T1 이후에 현재 사용자(A)를 처치했는지 확인합니다.
        const is_revenged = deathsSuffered.some(death => {
            const revengeTime = new Date(death.kill_time); // T2: X가 A를 처치한 시각 (X는 B여야 함)
            const revengeKiller = death.killer_id; // X 
            
            // 1. 데스가 원래 피해자(B)에 의해 발생했는지 확인
            const isCorrectKiller = revengeKiller === originalVictim;
            
            // 2. 복수가 원래 킬 기록보다 나중에 발생했는지 확인
            const isLaterTime = revengeTime > killTime;

            return isCorrectKiller && isLaterTime;
        });

        // 원래 킬 로그 객체에 새로 계산된 상태를 추가하여 반환합니다.
        return {
            ...kill,
            is_revenged
        };
    });
};


/**
 * 복수 미션 상태를 가져오고, 계산하고, 렌더링하는 핵심 컴포넌트입니다.
 * 부모 컴포넌트(App)로부터 전달받는 'userId' prop에 의해 작동됩니다.
 */
export const RevengeChecker = ({ username }) => {
    // --- 컴포넌트 상태 변수들 ---
    const [kill_log, setKill_log] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [lastSearchedId, setLastSearchedId] = useState('');

    const userIdRef = useRef(null);

    // 킬 로그를 가져오고 복수 상태를 계산하는 함수
    const fetchKillLogs = async (id) => {
        const currentUserId = id.trim();

        if (!currentUserId) {
            setKill_log([]);
            setLastSearchedId('');
            return;
        }

        setLoading(true);
        setError(null);
        setLastSearchedId(currentUserId);

        const killsApiUrl = `/db/players/${currentUserId}/kills`; 
        const deathsApiUrl = `/db/players/${currentUserId}/deaths`; 

        try {
            const [killsRes, deathsRes] = await Promise.all([
                axios.get(killsApiUrl),
                axios.get(deathsApiUrl)
            ]);

            const killsMade = killsRes.data.kill_logs || killsRes.data;
            const deathsSuffered = deathsRes.data.kill_logs || deathsRes.data;
            
            const finalKillLog = calculateRevengeStatus(killsMade, deathsSuffered);
            
            setKill_log(finalKillLog);
            
        } catch (err) {
            console.error(`Error fetching data for ${currentUserId}:`, err.response?.data || err);
            setError(`"${currentUserId}" 사용자의 데이터를 불러오지 못했습니다. 네트워크와 백엔드 상태를 확인하십시오.`);
            setKill_log([]);
        } finally {
            setLoading(false);
        }
    };
    
    // EFFECT: 외부 userId prop이 변경될 때마다 데이터를 가져옵니다.
    useEffect(() => {

        async function fetchInfo() {

            // ID 가져오기
            const resId = await axios.get(`/db/players?nickname=${username}`);
            const playerId = resId.data.id;
            userIdRef.current = playerId;

            await fetchKillLogs(playerId);

        }
        fetchInfo();
    }, [username]);

    // 전체 미션 상태와 필요한 조치를 계산합니다.
    const missionStatus = (() => {
        if (loading || error || !lastSearchedId || !(userIdRef.current)) {
            return { 
                complete: false, 
                message: '사용자 ID를 기다리는 중입니다...',
                targets: [] 
            };
        }
        
        // 현재 사용자가 만들었지만 아직 복수당하지 않은 모든 킬을 필터링합니다.
        const unavengedKills = kill_log.filter(kill => !kill.is_revenged);
        
        // 아직 복수하지 않은 고유한 피해자들(타겟)을 찾습니다.
        const requiredRevengeTargets = [...new Set(unavengedKills.map(kill => kill.dead_id || kill.death_id))];

        // --- 여기서 로직을 조정했습니다 ---
        // 최소한 하나의 킬이 복수당했다면 미션 완료(SUCCESS)로 간주합니다.
        const isAnyKillRevenged = kill_log.some(kill => kill.is_revenged);
        const missionComplete = isAnyKillRevenged;
        // ---------------------------

        return {
            complete: missionComplete,
            message: missionComplete ? 
                `⭐ 미션 성공: ${lastSearchedId}를 죽인 사람을 처지하셨습니다.` :
                `❌ 미션 실패: 아직 복수에 성공한 피해자가 없습니다.`,
            targets: requiredRevengeTargets
        };
    })();

    // 타겟 목록을 렌더링하는 헬퍼 함수
    const renderTargets = (targets) => {
        if (targets.length === 0) {
            if (kill_log.length > 0) {
                return <p>✅ 모든 이전 피해자가 **{lastSearchedId}**에 대한 복수를 완료했습니다.</p>;
            } 
        }

        return (
            <div>
                <p>
                    **남아있는 복수 목표**
                </p>
                <ul>
                    {targets.map((target, index) => (
                        <li key={target}>
                            🔥 복수 미션 #{index + 1}: **{target}** (원래 피해자)
                        </li>
                    ))}
                </ul>
            </div>
        );
    };

    // --- 컴포넌트 렌더링 ---
    return (
        <div className="RevengeChecker-container RevengeChecker-theme-blue"> {/* 필요한 두 클래스를 모두 적용했습니다 */}
            {/* 상단 섹션 */}
            <div className="RevengeChecker-status"> {/* 올바른 테마 스타일링을 위한 status 클래스 추가 */}
                <h3>[복수 미션 목표]</h3>
                <p>
                    **{lastSearchedId || '???'}**에게 죽임을 당한 유저들의 복수 상태를 추적합니다.
                    **성공 (TRUE)** 은 최소 한 명의 피해자가 **{lastSearchedId}**를 처치했음을 의미합니다.
                </p>
                <p>
                    전체 상태: 
                    {/* 색상 코딩을 위한 상태 클래스 적용 (TRUE/FALSE) */}
                    <span className={lastSearchedId ? (missionStatus.complete ? 'RevengeChecker-status-true' : 'RevengeChecker-status-false') : ''}>
                        {lastSearchedId ? missionStatus.complete ? 'TRUE' : 'FALSE' : 'NULL'}
                    </span>
                </p>
                <hr />
            </div>

            {/* 하단 섹션 (로그) */}
            <div>
                {loading && <p className="loading-message">...데이터 로딩 중...</p>}
                {error && <p className="error-message">오류: {error}</p>}

                {!loading && !error && lastSearchedId && (
                    <div className="RevengeChecker-log-box"> {/* 테마 스타일링을 위한 log-box 클래스 추가 */}
                        {/* <h4>**{lastSearchedId}**에 대한 미션 로그</h4> */}
                        {missionStatus.complete ? (
                            <p>
                                {missionStatus.message}
                            </p>
                        ) : (
                            <div>
                                <p>
                                    {missionStatus.message}
                                </p>
                                {renderTargets(missionStatus.targets)}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};