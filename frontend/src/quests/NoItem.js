import React, { useState, useEffect, useRef } from 'react';
import axios from 'axios';
import './RevengeChecker.css';



export const NoItem = ({ username }) => {
    // *** 컴포넌트 상태 변수들 ***
    const [missionComplete, setMissionComplete] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [lastSearchedId, setLastSearchedId] = useState('');

    const userIdRef = useRef(null);

    const fetchMissionStatus = async (id) => {
        const currentUserId = id.trim();

        if (!currentUserId) {
            setMissionComplete(false);
            setLastSearchedId('');
            return;
        }

        setLoading(true);
        setError(null);
        setLastSearchedId(currentUserId);

        const matchesApiUrl = `/db/players/${currentUserId}/matches`;

        try {
            const response = await axios.get(matchesApiUrl);
            const matchLogs = response.data.matches || response.data;

            const isCompleted = matchLogs.some(match => {
                const isWin = match.is_winner === true;
                const isNoNeedle = match.is_needle_used === false;
                const isNoShield = match.is_saved_by_shield === false;

                return isWin && isNoNeedle && isNoShield;
            });

            setMissionComplete(isCompleted);

        } catch (err) {
            console.error(`Error fetching match data for ${currentUserId}:`, err.response?.data || err);
            setError(`"${currentUserId}" 사용자의 매치 기록을 불러오지 못했습니다.`);
            setMissionComplete(false);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {

        async function fetchInfo() {

            // ID 가져오기
            const resId = await axios.get(`/db/players?nickname=${username}`);
            const playerId = resId.data.id;
            userIdRef.current = playerId;

            await fetchMissionStatus(playerId);
        }
        fetchInfo();
    }, [username]);

    // *** 미션 상태에 따른 메시지 결정 ***
    const missionMessage = missionComplete
        ? `⭐ 미션 성공: ${lastSearchedId}님은 아이템 사용 없이 승리 기록이 있습니다!`
        : `❌ 미션 실패: ${lastSearchedId}님은 아이템 사용 없이 승리 기록이 없습니다.`;

    // *** 컴포넌트 렌더링 (클래스 적용) ***
    return (
        /* 1. 공유 컨테이너 및 테마 클래스 적용 */
        <div className="RevengeChecker-container RevengeChecker-theme-blue NoItem-container">
            {/* 상단 섹션 */}
            <div className="NoItem-status">
                <h3>[노-아이템 승리 미션]</h3> {/* 헤딩 변경 */}
                <p>
                    **{lastSearchedId || '???'}**님, 순수 실력으로 승리 기록을 만드십시오.
                    **성공 조건**: 승리한 게임에서, **바늘**이나 **실드**를 사용하지 않았습니다.
                </p>
                <p>
                    전체 상태:
                    {/* 색상 구분을 위한 상태 클래스 적용 */}
                    <span className={lastSearchedId ? (missionComplete ? 'NoItem-status-true' : 'NoItem-status-false') : ''}>
                        {lastSearchedId ? (missionComplete ? 'TRUE' : 'FALSE') : 'NULL'}
                    </span>
                </p>
                <hr />
            </div>

            {/* 하단 섹션 (로그) */}
            <div>
                {loading && <p className="loading-message">...데이터 로딩 중...</p>}
                {error && <p className="error-message">오류: {error}</p>}

                {!loading && !error && lastSearchedId && (
                    <div className="RevengeChecker-log-box NoItem-log-box"> {/* 공유 로그 상자 스타일링 사용 */}
                        {/* <h4>**{lastSearchedId}**에 대한 미션 로그</h4> */}
                        <p style={{ textAlign: 'center' }}>
                            {missionMessage}
                        </p>
                        <p style={{ textAlign: 'center', fontSize: '0.9em', color: '#66ff66' }}>
                            {/* 성공 시 승리 횟수를 표시하는 간단한 로직 (또는 0) */}
                            {missionComplete
                                ? '순수 승리 기록이 확인되었습니다.'
                                : '추가적인 노-아이템 승리 기록이 필요합니다.'
                            }
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};