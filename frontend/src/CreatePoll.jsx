import React, { useState } from "react";
import { motion } from "framer-motion";
import { Upload, PlusCircle, Send } from "lucide-react";

function CreatePoll() {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [thumbUrl, setThumbUrl] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [pollId, setPollId] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();

    const payload = {
      question,
      options: options.map((text, idx) => ({ id: `opt${idx + 1}`, text })),
      thumbUrl,
      mediaUrl,
    };

    try {
      const res = await fetch("/api/polls", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (res.ok) {
        setPollId(data._id);
      } else {
        alert("❌ Error: " + (data.error || "Failed to create poll"));
      }
    } catch (err) {
      console.error("❌ Failed to create poll:", err);
    }
  }

  async function handleUpload(e, setUrl) {
    const file = e.target.files[0];
    if (!file) return;
    const formData = new FormData();
    formData.append("file", file);

    const res = await fetch("/api/upload", {
      method: "POST",
      body: formData,
    });
    const data = await res.json();
    setUrl(data.url);
  }

  return (
    <motion.div
      className="max-w-lg mx-auto p-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <h1 className="text-3xl font-bold text-center text-gray-800 mb-6">
        🎥 Create a Poll
      </h1>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl shadow-lg p-6 space-y-4"
      >
        {/* Question */}
        <input
          type="text"
          placeholder="Enter your question..."
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          className="w-full px-4 py-3 border rounded-xl text-lg focus:ring-2 focus:ring-blue-500"
          required
        />

        {/* Options */}
        {options.map((opt, idx) => (
          <input
            key={idx}
            type="text"
            placeholder={`Option ${idx + 1}`}
            value={opt}
            onChange={(e) =>
              setOptions(options.map((o, i) => (i === idx ? e.target.value : o)))
            }
            className="w-full px-4 py-3 border rounded-xl text-lg focus:ring-2 focus:ring-blue-500"
            required
          />
        ))}

        {/* Add Option Button */}
        <button
          type="button"
          onClick={() => setOptions([...options, ""])}
          className="flex items-center gap-2 px-4 py-2 bg-gray-700 text-white rounded-xl hover:bg-gray-800"
        >
          <PlusCircle size={18} /> Add Option
        </button>

        {/* Thumbnail Upload */}
        <label className="block cursor-pointer">
          <span className="flex items-center gap-2 text-gray-600 mb-2">
            <Upload size={18} /> Upload Thumbnail
          </span>
          <input
            type="file"
            accept="image/*"
            onChange={(e) => handleUpload(e, setThumbUrl)}
            className="hidden"
          />
        </label>
        {thumbUrl && (
          <img
            src={thumbUrl}
            alt="Thumbnail"
            className="rounded-xl w-full object-cover max-h-48 shadow"
          />
        )}

        {/* Video Upload */}
        <label className="block cursor-pointer">
          <span className="flex items-center gap-2 text-gray-600 mb-2">
            <Upload size={18} /> Upload Video
          </span>
          <input
            type="file"
            accept="video/*"
            onChange={(e) => handleUpload(e, setMediaUrl)}
            className="hidden"
          />
        </label>
        {mediaUrl && (
          <video
            src={mediaUrl}
            controls
            className="rounded-xl w-full max-h-60 shadow"
          />
        )}

        {/* Submit Button */}
        <button
          type="submit"
          className="w-full flex items-center justify-center gap-2 py-3 bg-blue-600 text-white text-lg font-semibold rounded-xl hover:bg-blue-700 shadow-md"
        >
          <Send size={20} /> Create Poll
        </button>
      </form>

      {/* Success Message */}
      {pollId && (
        <motion.div
          className="mt-6 p-4 bg-green-100 border border-green-300 rounded-xl text-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <p className="text-lg">🎉 Poll created successfully!</p>
          <p className="font-mono text-sm mt-1">ID: {pollId}</p>
          <a
            href={`${window.location.origin}/poll/${pollId}`}
            className="mt-2 inline-block text-blue-600 font-semibold"
          >
            👉 View & Share Poll
          </a>
        </motion.div>
      )}

      {/* Live Preview */}
      {(question || options.some((o) => o)) && (
        <motion.div
          className="mt-8 bg-gray-50 border rounded-2xl p-4 shadow-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
        >
          <h2 className="font-semibold text-lg mb-2">🔎 Live Preview</h2>
          <p className="text-gray-800 font-bold">{question}</p>
          <ul className="mt-2 space-y-2">
            {options.map(
              (opt, idx) =>
                opt && (
                  <li
                    key={idx}
                    className="px-4 py-2 bg-white border rounded-lg shadow-sm"
                  >
                    {opt}
                  </li>
                )
            )}
          </ul>
        </motion.div>
      )}
    </motion.div>
  );
}

export default CreatePoll;
