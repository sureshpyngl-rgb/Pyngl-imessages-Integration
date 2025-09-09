import React, { useEffect, useState } from "react";
import { useParams } from "react-router-dom";

function PollPlayer() {
  const { id } = useParams();
  const [poll, setPoll] = useState(null);
  const [counts, setCounts] = useState(null);

  useEffect(() => {
    if (!id) {
      console.error("❌ No poll ID in URL");
      return;
    }
    fetch(`/api/polls/${id}/metadata`)
      .then((res) => res.json())
      .then(setPoll)
      .catch((err) => console.error("❌ Failed to fetch poll:", err));
  }, [id]);

  async function vote(optionId) {
    const res = await fetch(`/api/polls/${id}/vote`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ optionId }),
    });
    const json = await res.json();
    setCounts(json.counts);
  }

  async function handleShare() {
    const pollUrl = `${window.location.origin}/poll/${id}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Vote: ${poll.question}`,
          text: "Join this poll and cast your vote!",
          url: pollUrl,
        });
      } else {
        await navigator.clipboard.writeText(pollUrl);
        alert("📋 Poll link copied! Paste it into iMessage or WhatsApp.");
      }
    } catch (err) {
      console.error("❌ Share failed:", err);
    }
  }

  if (!poll) return <h2 className="text-center mt-10 text-lg">Loading...</h2>;

  return (
    <div className="flex justify-center px-4 py-10 bg-gray-100 min-h-screen">
      <div className="w-full max-w-xl bg-white rounded-2xl shadow-lg p-6">
        
        {/* 🎥 Video */}
        <div className="flex justify-center mb-6">
          <video
            controls
            playsInline
            poster={poll.thumbUrl}
            className="w-full max-w-md rounded-lg shadow-md"
          >
            {poll.mediaUrl?.endsWith(".m3u8") ? (
              <source src={poll.mediaUrl} type="application/vnd.apple.mpegurl" />
            ) : (
              <source src={poll.mediaUrl} type="video/mp4" />
            )}
            Your browser does not support the video tag.
          </video>
        </div>

        {/* ❓ Question */}
        <h2 className="text-2xl font-bold text-gray-800 text-center mb-4">
          {poll.question}
        </h2>

        {/* 🗳 Options */}
        <div className="space-y-3">
          {poll.options.map((o) => (
            <button
              key={o.id}
              className="w-full bg-blue-500 hover:bg-blue-600 text-white font-medium px-4 py-3 rounded-lg transition duration-200"
              onClick={() => vote(o.id)}
            >
              {o.text}
            </button>
          ))}
        </div>

        {/* 📊 Results */}
        {counts && (
          <div className="mt-6 bg-gray-50 p-4 rounded-lg shadow-inner">
            <h3 className="text-lg font-semibold mb-2 text-gray-700">Results</h3>
            {Object.entries(counts).map(([k, v]) => (
              <div key={k} className="flex justify-between text-gray-600">
                <span>{poll.options.find((o) => o.id === k)?.text}</span>
                <span className="font-bold">{v}</span>
              </div>
            ))}
          </div>
        )}

        {/* 📩 Share Button */}
        <div className="flex justify-center mt-6">
          <button
            onClick={handleShare}
            className="bg-green-600 hover:bg-green-700 text-white px-6 py-3 rounded-lg font-semibold transition duration-200 shadow-md"
          >
            📩 Share Poll
          </button>
        </div>
      </div>
    </div>
  );
}

export default PollPlayer;
