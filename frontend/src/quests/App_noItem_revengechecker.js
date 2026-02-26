import React, { useState, useEffect } from 'react';
import { RevengeChecker } from './RevengeChecker';
import { NoItem } from './NoItem';

// --- START: Merged Logic and Component from RevengeChecker.jsx ---
const App = () => {
    // 1. State to manage the text currently in the input field
    const [targetUserId, setTargetUserId] = useState('');

    // 2. State to hold the final ID that triggers the search (only updates on button click)
    const [searchId, setSearchId] = useState('');

    // Handler to start the search when the button is clicked
    const handleSearch = () => {
        // Update the searchId state, which is passed as a prop, triggering useEffect in RevengeChecker
        setSearchId(targetUserId);
    };

    return (
        <div>
            
            {/* --- Input and Button Area (The App.jsx Plane) --- */}
            <div>
                <label>
                    User ID 입력:
                    <input
                        type="text"
                        value={targetUserId}
                        onChange={(e) => setTargetUserId(e.target.value)}
                        placeholder="e.g., user1"
                    />
                </label>
                <button 
                    onClick={handleSearch} 
                >
                    확인
                </button>
            </div>
            {/* <h1>///////////이제부터 함수로 넘어감//////////</h1> */}
            <hr />
            <div>
                <RevengeChecker userId={searchId} /> 
                <NoItem userId={searchId} /></div>
            {/* --- The RevengeChecker Component --- */}
            {/* Now just calling the component defined above */}

            </div>
        
    );
};

export default App;
