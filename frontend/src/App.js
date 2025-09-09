import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import PollPlayer from "./PollPlayer";
import CreatePoll from "./CreatePoll";

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<CreatePoll />} />
        {/* ✅ Add /poll/:id route */}
        <Route path="/poll/:id" element={<PollPlayer />} />
        {/* ✅ Keep fallback short link */}
        <Route path="/:id" element={<PollPlayer />} />
        {/* <Route
          path="/"
          element={<h2>Welcome! Go to /create to make a poll.</h2>}
        /> */}
      </Routes>
    </Router>
  );
}

export default App;
