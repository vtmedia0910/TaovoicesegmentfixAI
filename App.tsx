import React, { useState, useEffect, useCallback } from 'react';
import { Segment, Sentence } from './types';
import { createSegmentsFromSentences } from './utils/segmentation';
import { countSyllables } from './utils/syllableCounter';
import Tab3Editor from './components/Tab3Editor';
// FIX: Removed SaveIcon as it was only used by the deleted ApiKeyManager
import { ResetIcon } from './components/icons';

const TabButton: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean; }> = ({ active, onClick, children, disabled }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={`px-4 py-3 text-sm font-semibold border-b-4 transition-colors duration-200 ${
      active
        ? 'border-indigo-500 text-indigo-600'
        : 'border-transparent text-slate-500 hover:text-indigo-500'
    } ${disabled ? 'cursor-not-allowed text-slate-400' : ''}`}
  >
    {children}
  </button>
);

// FIX: Removed ApiKeyManager component to comply with coding guidelines.
// The API key must be handled via environment variables.

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState('step1');
  const [inputText, setInputText] = useState('');
  const [sentences, setSentences] = useState<Sentence[]>([]);
  const [segments, setSegments] = useState<Segment[]>([]);

  useEffect(() => {
    try {
      const savedState = localStorage.getItem('vietVoiceProEditorState');
      if (savedState) {
        const { inputText, sentences, segments, activeTab } = JSON.parse(savedState);
        if (inputText) setInputText(inputText);
        if (sentences) setSentences(sentences);
        if (segments) setSegments(segments);
        if (activeTab) setActiveTab(activeTab);
      }
    } catch (error) {
      console.error("Failed to load state from localStorage", error);
    }
  }, []);

  const saveState = useCallback(() => {
    try {
      const state = { inputText, sentences, segments, activeTab };
      localStorage.setItem('vietVoiceProEditorState', JSON.stringify(state));
    } catch (error) {
      console.error("Failed to save state to localStorage", error);
    }
  }, [inputText, sentences, segments, activeTab]);

  useEffect(() => {
    const handler = setTimeout(() => {
        saveState();
    }, 500); // Debounce saving
    return () => clearTimeout(handler);
  }, [saveState]);

  const handleProcessToStep2 = () => {
    // Vietnamese Sentence Boundary Detection
    const detectedSentences = inputText
        .replace(/([.!?])\s*(?=[A-ZÀ-ỹ])/g, "$1|")
        .split('|')
        .map(s => s.trim())
        .filter(s => s.length > 0)
        .map((s, i) => ({ id: i, text: s }));
    setSentences(detectedSentences);
    setActiveTab('step2');
  };

  const handleProcessToStep3 = () => {
    const generatedSegments = createSegmentsFromSentences(sentences.map(s => s.text));
    setSegments(generatedSegments);
    setActiveTab('step3');
  };

  const handleNewSession = () => {
    if (window.confirm('Bạn có chắc muốn xóa tất cả dữ liệu (segments, input text) và bắt đầu phiên mới? Hành động này không thể hoàn tác.')) {
      setInputText('');
      setSentences([]);
      setSegments([]);
      localStorage.removeItem('vietVoiceProEditorState');
      setActiveTab('step1');
      alert('Đã bắt đầu phiên làm việc mới.');
    }
  };
  
  const totalSyllables = sentences.reduce((acc, s) => acc + countSyllables(s.text), 0);
  const totalWords = sentences.reduce((acc, s) => acc + s.text.split(/\s+/).filter(Boolean).length, 0);

  const renderContent = () => {
    switch (activeTab) {
      case 'step1':
        return (
            <div className="p-6 bg-white rounded-lg shadow-md">
                <h2 className="text-xl font-bold text-slate-800 mb-4">① PHÂN TÁCH CÂU & SỬA THỦ CÔNG</h2>
                <textarea
                    className="w-full h-64 p-4 border border-slate-300 rounded-md focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition"
                    placeholder="Dán văn bản gốc vào đây..."
                    value={inputText}
                    onChange={(e) => setInputText(e.target.value)}
                />
                <div className="flex justify-end mt-4">
                    <button
                        onClick={handleProcessToStep2}
                        disabled={!inputText.trim()}
                        className="px-6 py-2 bg-indigo-600 text-white font-semibold rounded-md shadow-sm hover:bg-indigo-700 disabled:bg-slate-400 disabled:cursor-not-allowed transition-colors"
                    >
                        Phân Tách Câu & Chuyển Sang Bước 2
                    </button>
                </div>
            </div>
        );
      case 'step2':
        return (
            <div className="p-6 bg-white rounded-lg shadow-md">
                <h2 className="text-xl font-bold text-slate-800 mb-4">② TẠO VOICE SEGMENTS (CẮT CỨNG)</h2>
                <div className="mb-4 p-4 bg-slate-50 border border-slate-200 rounded-md grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
                    <div><span className="block text-sm text-slate-500">Tổng số câu</span><span className="text-2xl font-bold text-indigo-600">{sentences.length}</span></div>
                    <div><span className="block text-sm text-slate-500">Tổng số từ</span><span className="text-2xl font-bold text-indigo-600">{totalWords}</span></div>
                    <div><span className="block text-sm text-slate-500">Tổng âm tiết</span><span className="text-2xl font-bold text-indigo-600">{totalSyllables}</span></div>
                    <div><span className="block text-sm text-slate-500">Tổng ký tự</span><span className="text-2xl font-bold text-indigo-600">{inputText.length}</span></div>
                </div>
                <div className="max-h-96 overflow-y-auto space-y-3 pr-2">
                    {sentences.map((sentence, index) => (
                        <div key={sentence.id} className="p-3 bg-white border border-slate-200 rounded-md flex items-start gap-3">
                            <span className="text-sm font-medium text-indigo-500 bg-indigo-100 rounded-full w-6 h-6 flex items-center justify-center flex-shrink-0 mt-1">{index + 1}</span>
                            <p className="text-slate-700">{sentence.text}</p>
                        </div>
                    ))}
                </div>
                <div className="flex justify-end mt-4">
                    <button
                        onClick={handleProcessToStep3}
                        className="px-6 py-2 bg-green-600 text-white font-semibold rounded-md shadow-sm hover:bg-green-700 transition-colors"
                    >
                        Tạo Segments & Chuyển Sang Editor
                    </button>
                </div>
            </div>
        );
      case 'step3':
        return <Tab3Editor initialSegments={segments} setParentSegments={setSegments} />;
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex justify-between items-center py-3">
          <h1 className="text-2xl font-bold text-slate-800">VietVoice Pro Editor</h1>
          <button onClick={handleNewSession} className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-red-600 bg-red-100 rounded-md hover:bg-red-200 transition-colors">
            <ResetIcon className="w-4 h-4" />
            Bắt Đầu Phiên Mới
          </button>
        </div>
        <nav className="border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex">
              <TabButton active={activeTab === 'step1'} onClick={() => setActiveTab('step1')}>① PHÂN TÁCH CÂU</TabButton>
              <TabButton active={activeTab === 'step2'} onClick={() => setActiveTab('step2')} disabled={sentences.length === 0}>② TẠO SEGMENTS</TabButton>
              <TabButton active={activeTab === 'step3'} onClick={() => setActiveTab('step3')} disabled={segments.length === 0}>③ EDITOR & XUẤT</TabButton>
            </div>
          </div>
        </nav>
      </header>
      <main className="max-w-7xl mx-auto py-6 sm:px-6 lg:px-8">
        {renderContent()}
      </main>
    </div>
  );
};

export default App;
