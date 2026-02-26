import './PlayerList.css';

const PlayerList = ({ players = [], isRanked = false }) => {

    if (players.length === 0) return;
    
    const sortedPlayers = [...players].sort((a, b) => b.level - a.level);

    const tableRows = sortedPlayers.map((player, index) => {
        const rank = index + 1;
        let rankClass = 'rank-default';

        let rankContent;
        if (!isRanked)
            rankContent = '-';
        else if (rank === 1) {
            rankContent = <span className="medal-badge gold">🥇</span>; // Using 'medal-badge' for consistency
            rankClass = 'rank-gold';
        } else if (rank === 2) {
            rankContent = <span className="medal-badge silver">🥈</span>;
            rankClass = 'rank-silver';
        } else if (rank === 3) {
            rankContent = <span className="medal-badge bronze">🥉</span>;
            rankClass = 'rank-bronze';
        } else {
            rankContent = rank;
        }

        return (
            <tr key={player.nickname} className={rankClass}>
                <td className="rank-cell">
                    <div className="rank-content">{rankContent}</div>
                </td>
                <td className="nickname-cell">
                    <div className="player-info-wrapper">
                        <span className="player-avatar-icon"></span>
                        <span className="player-nickname-text">{player.nickname}</span>
                    </div>
                </td>
                <td className="level-cell">
                    <div className="level-content">{player.level}</div>
                </td>
            </tr>
        );
    });

    return (
        <div className="ranking-container retro-style">
            <h2 className="ranking-header">{isRanked ? "Ranking" : "플레이어"}</h2>

            <table className="player-ranking-table">
                <tbody>
                    {tableRows}
                </tbody>
            </table>
        </div>
    );
};

export default PlayerList;