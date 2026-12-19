import { useState } from "react";
import { Box, Tab, Tabs } from "@mui/material";
import FinanceTracker from "./components/FinanceTracker";
import NetWorthTracker from "./components/NetWorthTracker";

function App() {
    const [activeTab, setActiveTab] = useState(0);

    return (
        <Box>
            <Box sx={{ borderBottom: 1, borderColor: "divider", px: 2, pt: 1 }}>
                <Tabs
                    value={activeTab}
                    onChange={(_, value) => setActiveTab(value)}
                    aria-label="Tracker navigation"
                    sx={{
                        "& .MuiTab-root": {
                            color: "#b0bec5",
                            fontWeight: "bold",
                            fontSize: "1rem"
                        },
                        "& .MuiTab-root.Mui-selected": {
                            color: "#2196f3"
                        },
                        "& .MuiTabs-indicator": {
                            backgroundColor: "#2196f3",
                            height: 3
                        }
                    }}
                >

                    <Tab label="Finance Tracker" id="tracker-tab-0" aria-controls="tracker-panel-0" />
                    <Tab label="Net Worth Tracker" id="tracker-tab-1" aria-controls="tracker-panel-1" />
                </Tabs>
            </Box>
            <Box
                role="tabpanel"
                id="tracker-panel-0"
                aria-labelledby="tracker-tab-0"
                hidden={activeTab !== 0}
            >
                <FinanceTracker />
            </Box>
            <Box
                role="tabpanel"
                id="tracker-panel-1"
                aria-labelledby="tracker-tab-1"
                hidden={activeTab !== 1}
            >
                <NetWorthTracker />
            </Box>
        </Box>
    );
}

export default App;
