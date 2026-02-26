import Button from './Button';
import React, { useState, useContext, useEffect } from 'react';
import './Footer.css';
import { PlayerContext } from "../App";
import TabList from "../components/TabList";
import Inventory from "../components/Inventory";
import Window from "../components/Window";
import Shop from "../windows/Shop";
import axios from "axios";
import CellStepping from '../quests/CellStepping';
import CountUsedItem from '../quests/CountUsedItem';
import SaveTheChildren from '../quests/SaveTheChildren';
import Wheel from '../quests/Wheel';
import NeedleQuest from '../quests/NeedleQuest';
import { RevengeChecker } from '../quests/RevengeChecker';
import { NoItem } from '../quests/NoItem';

const Footer = React.memo(function Footer() {

    const { username } = useContext(PlayerContext);

    // 상점 ON / OFF
    const [shopOpen, setShopOpen] = useState(false);

    // 마이페이지 ON / OFF
    const [myPageOpen, setMyPageOpen] = useState(false);

    // 내 정보
    const [profile, setProfile] = useState(null);

    // 경기 전적
    const [matches, setMatches] = useState(null);


    // 퀘스트창 스타일
    const questStyle = {
        width: 800,
        height: 600,
        border: "5px solid black",
        display: "flex",
        justifyContent: "center",
        alignItems: "center"
    }

    useEffect(() => {
        async function fetchInfo() {
            const profile = await axios.get(`/db/players?nickname=${username}`);
            setProfile(profile.data);
            const matches = await axios.get(`/db/players/${profile.data.id}/matches`);
            setMatches(matches.data.matches);
        }
        fetchInfo();
    }, [])

    return (
        <div className='Footer'>
            <Button className='shop' onClick={() => { setShopOpen(true); setMyPageOpen(false); }} color="#00ccfa" width={100} height={40}>상점</Button>
            <Button className='mypage' onClick={() => { setShopOpen(false); setMyPageOpen(true); }} color="#00ccfa" width={100} height={40}>마이페이지</Button>
            <Button className='off' onClick={() => { if (window.confirm("정말 로그아웃하시겠습니까?")) { window.location.reload(); } }} color="#FF0000" width={100} height={40}>로그아웃</Button>

            <div className="shop">
                {shopOpen && <Window title="상점" onClose={() => setShopOpen(false)}>
                    <Shop />
                </Window>}
            </div>
            <div className="my-page">
                {myPageOpen && <Window title="마이페이지" onClose={() => setMyPageOpen(false)}>
                    <div className="my-page-contents">
                        <TabList align="right" width={900} height={730}>
                            <div className="내정보">
                                <div>아이디: {profile.id}</div>
                                <div>레벨: {profile.level}</div>
                                <div>잔액: {profile.money} 원</div>
                                <div>닉네임: {profile.nickname}</div>
                                <div>경기 수: {matches.length}</div>
                                <div>승리 횟수: {matches.filter(m => m.is_winner).length}</div>
                                <div>연속 승리 횟수: {
                                    [...matches]
                                        .sort((a, b) => b.played_time - a.played_time)
                                        .reduce((acc, cur) => acc.cont && cur.is_winner
                                            ? { cont: true, cnt: acc.cnt + 1 }
                                            : { cont: false, cnt: acc.cnt },
                                            { cont: true, cnt: 0 }
                                        ).cnt
                                }</div>
                                <div>패배 횟수: {matches.filter(m => !(m.is_winner)).length}</div>
                                <div>승률: {matches.length === 0 ? 0 : matches.filter(m => m.is_winner).length / matches.length}</div>
                            </div>
                            <div className="내아이템">
                                <Inventory username={username} slotSize={100} />
                            </div>
                            <div className="퀘스트">
                                <div className='quest-wrapper'>
                                    <TabList align="left" tabSize='16px'>
                                        <div className='땅따먹기' style={questStyle}>
                                            <CellStepping username={username} />
                                        </div>
                                        <div className='아이템 10회 사용하기' style={questStyle}>
                                            <CountUsedItem username={username} />
                                        </div>
                                        <div className='세이브 더 칠드런' style={questStyle}>
                                            <SaveTheChildren username={username} />
                                        </div>
                                        <div className='이벤트 룰렛' style={questStyle}>
                                            <Wheel username={username} />
                                        </div>
                                        <div className='바늘 사용하기' style={questStyle}>
                                            <NeedleQuest username={username} />
                                        </div>
                                        <div className='미션: 복수하기' style={questStyle}>
                                            <RevengeChecker username={username} />
                                        </div>
                                        <div className='미션: 순수승리' style={questStyle}>
                                            <NoItem username={username} />
                                        </div>
                                    </TabList>
                                </div>
                            </div>
                        </TabList>
                    </div>
                </Window>}
            </div>
        </div>
    )
});

export default Footer;