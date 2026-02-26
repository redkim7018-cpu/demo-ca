import "./Inventory.css";
import ItemSlots from "./ItemSlots";
import SkillSlots from "./SkillSlots";
import axios from "axios";
import SlotItem from "../data/SlotItem";
import React, { useState, useEffect, useCallback, useRef } from "react";

const Inventory = React.memo(function Inventory({ username = "고수", reloadKey = 0, hideSkillSlots = false, slotSize = "" }) {
    const [skillItems, setSkillItems] = useState(Array(6).fill(null));
    const skillItemsRef = useRef(skillItems);
    const [inventoryItems, setInventoryItems] = useState(Array(30).fill(null));
    const inventoryItemsRef = useRef(inventoryItems);

    const [heldItem, setHeldItem] = useState(null);
    const [heldItemPosition, setHeldItemPosition] = useState({ x: 0, y: 0 });

    const handleMouseMove = useCallback((e) => {
        if (heldItem) {
            setHeldItemPosition({ x: e.clientX, y: e.clientY });
        }
    }, [heldItem]);

    const handleClickGlobal = useCallback((e) => {
        if (heldItem && !e.target.closest('.ItemSlots-cell')) {
            const { item, sourceArea, sourceIndex } = heldItem;
            const setItems = sourceArea === 'skills' ? setSkillItems : setInventoryItems;

            setItems(prevItems => {
                const newItems = [...prevItems];
                if (newItems[sourceIndex] === null) {
                    newItems[sourceIndex] = item;
                } else if (newItems[sourceIndex].id === item.id) {
                    newItems[sourceIndex].count += item.count;
                } else {
                    const emptyIndex = newItems.findIndex(i => i === null);
                    if (emptyIndex !== -1) newItems[emptyIndex] = item;
                    else newItems[sourceIndex] = item;
                }
                return newItems;
            });
            setHeldItem(null);
        }
    }, [heldItem]);

    useEffect(() => {
        skillItemsRef.current = skillItems;
    }, [skillItems])
    useEffect(() => {
        inventoryItemsRef.current = inventoryItems;
    }, [inventoryItems])

    useEffect(() => {
        // 언마운트 시 현재 상태 DB에 저장
        return () => {
            async function saveSlots() {
                // ID 가져오기
                const resId = await axios.get(`/db/players?nickname=${username}`);
                const playerId = resId.data.id;

                // 스킬셋 저장
                const skillslotsToSave = skillItemsRef.current.map((item, idx) =>
                    item
                        ? { slot_number: idx + 1, item_id: item.id, quantity: item.count }
                        : null
                )
                    .filter(Boolean);

                await axios.put(`/db/players/${playerId}/skillset`, { skillset: skillslotsToSave });

                // 인벤토리 저장
                const inventorySlotsToSave = inventoryItemsRef.current.reduce((acc, item) => {
                    if (!item) return acc; // null 건너뛰기

                    const existing = acc.find(i => i.item_id === item.id);
                    if (existing) {
                        existing.quantity += item.count; // 동일 id면 count 합침
                    } else {
                        acc.push({ item_id: item.id, quantity: item.count });
                    }

                    return acc;
                }, []);
                console.log(inventorySlotsToSave);

                await axios.put(`/db/players/${playerId}/storage`, { items: inventorySlotsToSave });
            }
            saveSlots();
        }
    }, []);

    useEffect(() => {
        console.log("reloaded");
    });

    useEffect(() => {
        async function fetchSkillSlots() {
            try {
                const resId = await axios.get(`/db/players?nickname=${username}`);
                const playerId = resId.data.id;

                const resSkillslots = await axios.get(`/db/players/${playerId}/skillset`);

                const skillslots = [null, null, null, null, null, null];

                resSkillslots["data"].forEach(entry => {
                    const itemInfo = entry["item"];
                    skillslots[entry["slot_number"] - 1] = new SlotItem(itemInfo["id"], itemInfo["name"], itemInfo["image"], itemInfo["description"], entry["quantity"]);
                });

                setSkillItems(skillslots);
            } catch (err) {
                console.error(err);
            }
        }

        async function fetchStorage() {
            try {
                const resId = await axios.get(`/db/players?nickname=${username}`);
                const playerId = resId.data.id;

                const resStorage = await axios.get(`/db/players/${playerId}/storage`);
                const resItemInfo = await axios.get(`/db/items`);
                console.log(resStorage["data"]);
                console.log(resItemInfo["data"]);

                const storage = resStorage["data"].map(entry => {
                    const itemInfo = entry["item"];
                    return new SlotItem(itemInfo["id"], itemInfo["name"], itemInfo["image"], itemInfo["description"], entry["quantity"]);
                })

                while (storage.length < 30) {
                    storage.push(null);
                }

                setInventoryItems(storage);
            } catch (err) {
                console.error(err);
            }
        }

        fetchStorage();
        fetchSkillSlots();
    }, [reloadKey])

    useEffect(() => {
        document.addEventListener('mousemove', handleMouseMove);
        document.addEventListener('click', handleClickGlobal, true);
        return () => {
            document.removeEventListener('mousemove', handleMouseMove);
            document.removeEventListener('click', handleClickGlobal, true);
        };
    }, [handleMouseMove, handleClickGlobal]);

    const handleSlotClick = (targetArea, targetIndex, e) => {
        const getItems = (area) => area === 'skills' ? skillItems : inventoryItems;
        const setItems = (area) => area === 'skills' ? setSkillItems : setInventoryItems;

        const targetItems = getItems(targetArea);
        const setTargetItems = setItems(targetArea);
        const targetItem = targetItems[targetIndex];

        if (!heldItem) {
            if (!targetItem) return;
            setHeldItemPosition({ x: e.clientX, y: e.clientY });
            setHeldItem({ item: targetItem, sourceArea: targetArea, sourceIndex: targetIndex });
            setTargetItems(prev => prev.map((item, i) => i === targetIndex ? null : item));
            return;
        }

        const { item: heldItemData } = heldItem;

        if (targetItem && targetItem.id === heldItemData.id) {
            setTargetItems(prev => {
                const newItems = [...prev];
                newItems[targetIndex].count += heldItemData.count;
                return newItems;
            });
            setHeldItem(null);
            return;
        }

        setTargetItems(prev => prev.map((item, i) => i === targetIndex ? heldItemData : item));
        setHeldItem(targetItem ? { item: targetItem, sourceArea: targetArea, sourceIndex: targetIndex } : null);
    };

    const handleSlotRightClick = (targetArea, targetIndex, e) => {
        const getItems = (area) => area === 'skills' ? skillItems : inventoryItems;
        const setItems = (area) => area === 'skills' ? setSkillItems : setInventoryItems;
        const targetItems = getItems(targetArea);
        const targetItem = targetItems[targetIndex];
        const setTargetItems = setItems(targetArea);

        // --- Case 1: Holding an item (logic for dropping one) ---
        if (heldItem) {
            const heldItemData = heldItem.item;

            // Sub-case 1a: Right-click on an EMPTY slot to drop one.
            if (targetItem === null) {
                if (heldItemData.count > 1) {
                    setTargetItems(prev => {
                        const newItems = [...prev];
                        newItems[targetIndex] = { ...heldItemData, count: 1 };
                        return newItems;
                    });
                    setHeldItem({
                        ...heldItem,
                        item: { ...heldItemData, count: heldItemData.count - 1 },
                    });
                } else if (heldItemData.count === 1) {
                    setTargetItems(prev => {
                        const newItems = [...prev];
                        newItems[targetIndex] = heldItemData;
                        return newItems;
                    });
                    setHeldItem(null);
                }
            }
            // Sub-case 1b: Right-click on a slot with the SAME item type to add one.
            else if (targetItem.id === heldItem.item.id) {
                setTargetItems(prev => {
                    const newItems = [...prev];
                    newItems[targetIndex].count += 1;
                    return newItems;
                });

                if (heldItemData.count === 1) {
                    setHeldItem(null);
                } else {
                    setHeldItem({
                        ...heldItem,
                        item: { ...heldItemData, count: heldItemData.count - 1 },
                    });
                }
            }
        }
        // --- Case 2: NOT holding an item (logic for picking up one) ---
        else {
            if (!targetItem) return; // Can only pick up from a non-empty slot.

            // If the stack has more than one item...
            if (targetItem.count > 1) {
                // ...decrement the stack in the slot.
                setTargetItems(prev => {
                    const newItems = [...prev];
                    newItems[targetIndex] = { ...targetItem, count: targetItem.count - 1 };
                    return newItems;
                });
                // ...and start holding one item.
                setHeldItemPosition({ x: e.clientX, y: e.clientY });
                setHeldItem({
                    item: { ...targetItem, count: 1 },
                    sourceArea: targetArea,
                    sourceIndex: targetIndex
                });
            }
            // If it's the last item in the stack, just pick it up normally (like a left-click).
            else if (targetItem.count === 1) {
                setHeldItemPosition({ x: e.clientX, y: e.clientY });
                setHeldItem({ item: targetItem, sourceArea: targetArea, sourceIndex: targetIndex });
                setTargetItems(prev => prev.map((item, i) => i === targetIndex ? null : item));
            }
        }
    };

    return (
        <>
            <div className="Inventory">
                {!hideSkillSlots &&
                    <SkillSlots
                        items={skillItems}
                        onSlotClick={(index, e) => handleSlotClick('skills', index, e)}
                        onSlotRightClick={(index, e) => handleSlotRightClick('skills', index, e)}
                        isItemHeld={!!heldItem}
                        cellSize={slotSize == "" ? 80 : slotSize}
                    />
                }
                <ItemSlots
                    items={inventoryItems}
                    onSlotClick={(index, e) => handleSlotClick('inventory', index, e)}
                    onSlotRightClick={(index, e) => handleSlotRightClick('inventory', index, e)}
                    columnCount={6}
                    isItemHeld={!!heldItem}
                    cellSize={slotSize == "" ? 80 : slotSize}
                />
            </div>

            {heldItem && (
                <div
                    className='drag-item'
                    style={{
                        position: 'fixed',
                        left: heldItemPosition.x,
                        top: heldItemPosition.y,
                        transform: 'translate(-50%, -50%)',
                        pointerEvents: 'none',
                        zIndex: 1000,
                    }}
                >
                    <img src={heldItem.item.img} alt={heldItem.item.title} />
                    {heldItem.item.count > 1 && <div className="item-count">{heldItem.item.count}</div>}
                </div>
            )}
        </>
    );
});

export default Inventory;