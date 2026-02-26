import "./SkillSlots.css";
import ItemSlots from "./ItemSlots";

/**
 * 스킬 슬롯 UI를 표시하는 컴포넌트입니다.
 * @param {{
 *   items: (import('../data/Item').default|null)[],
 *   onSlotClick: (index: number, event: MouseEvent) => void,
 *   onSlotRightClick: (index: number, event: MouseEvent) => void,
 *   isItemHeld: boolean,
 *   cellSize: number,
 * }} props
 */
export default function SkillSlots({
    items = [],
    onSlotClick = () => { },
    onSlotRightClick = () => { },
    isItemHeld = false,
    cellSize = 100,
}) {
    const DEFAULT_SLOT_COUNT = 6;

    return (
        <div className="SkillSlots">
            <div className="slot-key-overlay">
                {Array.from({ length: DEFAULT_SLOT_COUNT }).map((_, idx) => (
                    <div key={idx} className="slot-key">
                        {idx + 1}
                    </div>
                ))}
            </div>

            <ItemSlots
                items={items}
                onSlotClick={onSlotClick}
                onSlotRightClick={onSlotRightClick}
                isItemHeld={isItemHeld}
                cellSize={cellSize}
                columnCount={DEFAULT_SLOT_COUNT}
                className="skill-slots-grid"
            />
        </div>
    );
}