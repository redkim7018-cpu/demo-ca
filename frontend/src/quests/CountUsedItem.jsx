import { useState, useEffect } from 'react';
import './CountUsedItem.css';
import axios from 'axios';
import Item_with_character from "../images/Item_with_character.png"


function CountUsedItem({ username }) {
    const [skillsetData, setSkillsetData] = useState({ skillsets: [] });
    const [prevSkillsetData, setPrevSkillsetData] = useState([]);
    useEffect(() => {
        async function fetchInfo() {

            // ID 가져오기
            const resId = await axios.get(`/db/players?nickname=${username}`);
            const playerId = resId.data.id;

            const url = `/db/players/${playerId}/skillset`;
            axios.get(url).then(res => {
                const newData = res.data.skillsets || [];
                if (!prevSkillsetData.length) {
                    setPrevSkillsetData(newData);
                }

                setSkillsetData({ skillsets: newData });
            });

        }
        fetchInfo();
    }, [username]);

    const Count_Skill = () => {
        const skillsetsArray = skillsetData?.skillsets || [];
        if (!prevSkillsetData || !prevSkillsetData.length) return `0/10`;

        let count = 0;

        for (let prevItem of prevSkillsetData) {
            const newItem = skillsetsArray.find(s => s.item.id === prevItem.item.id);

            let dif = 0;

            if (!newItem) {
                dif = prevItem.quantity;
            } else {
                dif = prevItem.quantity - newItem.quantity;
            }


            if (dif > 0)
                count += dif;
        }

        return count >= 10 ? '✅ 퀘스트 완료!' : `${count} / 10`;
    };


    return (
        <div className='Covered_All'>
            <img src={Item_with_character} alt='아이템 자랑' className='Item_with_character' />
            <div className='Covered_Text'>
                <p className='Content'>아이템 10회 사용</p>
                <p className='Result'>{Count_Skill()}</p>
            </div>
        </div>
    );
};

export default CountUsedItem;
