import "./Shop.css"
import ItemCard from "../components/ItemCard";
import TabList from "../components/TabList";
import { useContext, useEffect, useState } from "react";
import { PlayerContext } from "../App";
import Inventory from "../components/Inventory";
import axios from "axios";

const Shop = () => {

    const { username } = useContext(PlayerContext);

    const [items, setItems] = useState([]);

    const [reloadKey, setReloadKey] = useState(0);

    // 상점 잔액
    const [money, setMoney] = useState(0);

    useEffect(() => {
        async function fetchItems() {
            try {
                const resItemInfo = await axios.get(`/db/items`);
                setItems(resItemInfo["data"]["items"]);
            } catch (err) {
                console.error(err);
            }
        }
        fetchItems();


        async function fetchMoney() {
            try {
                const resId = await axios.get(`/db/players?nickname=${username}`);
                const playerId = resId.data.id;

                const resMoney = await axios.get(`/db/players/${playerId}/money`);
                setMoney(resMoney.data.money);
            } catch (err) {
                console.error(err);
            }
        }

        fetchMoney();
    }, [])

    // 상점 구매 시
    const handleOnPurchase = async (item_id, price) => {

        // ID 가져오기
        const resId = await axios.get(`/db/players?nickname=${username}`);
        const playerId = resId.data.id;

        // 잔액 차감
        const moneyLeft = money - price;
        if (moneyLeft < 0) {
            alert("잔액이 부족합니다.");
            return;
        }
        else {
            // 구매
            await axios.post(`/db/players/${playerId}/purchase`, { item_id, quantity: 1 })
            await axios.put(`/db/players/${playerId}/money`, { money: moneyLeft })
            setMoney(moneyLeft);

            // 인벤토리 다시 로드
            setReloadKey(prev => prev + 1);
        }
    }

    return (
        <div className="Shop">
            <TabList className="tab-list-container">
                <div className="아이템">
                    <div className="item-card-list">
                        {
                            items.map((entry, idx) =>
                                <ItemCard
                                    key={idx}
                                    itemId={entry["id"]}
                                    name={entry["name"]}
                                    imgURL={entry["image"]}
                                    price={entry["price"]}
                                    onClick={(itemId, price) => handleOnPurchase(itemId, price)}
                                />
                            )
                        }
                    </div>
                </div>
                <div className="장식">
                    <div className="item-card-list">

                    </div>
                </div>
            </TabList>
            <div className="sub-section">
                <Inventory username={username} reloadKey={reloadKey} hideSkillSlots={true} />
                <div className="money">
                    <span className="label">잔    액</span>
                    <span className="amount">
                        <span className="number">{money.toLocaleString()}</span>
                        <span className="won"> 원</span>
                    </span>
                </div>
            </div>
        </div>
    )
}

export default Shop;