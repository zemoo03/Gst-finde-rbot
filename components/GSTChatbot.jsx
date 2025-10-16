'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Search } from 'lucide-react';

export default function GSTChatbot() {
    // State to hold the chat messages
    const [messages, setMessages] = useState([
        {
            type: 'bot',
            content: 'Hello! I can help you find GST rates. You can search by HSN code or product description.',
            timestamp: new Date()
        }
    ]);
    const [input, setInput] = useState('');
    const [isTyping, setIsTyping] = useState(false);
    const messagesEndRef = useRef(null);

    // Scroll function
    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    // Auto-scroll on new messages
    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    // Function to call the API route and get GST data
    const searchGSTData = async (query) => {
        try {
            const response = await fetch('/api/gst-search', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ query })
            });

            if (!response.ok) {
                // Throw an error with the status for better debugging
                throw new Error(`Search request failed with status: ${response.status}`);
            }

            const data = await response.json();
            // The API route should return { results: [...] }
            return data.results || []; 
        } catch (error) {
            console.error('Search error:', error);
            // Return empty array on failure, which will trigger the 'not found' message
            return []; 
        }
    };

    // Function to format the results into a readable bot message
    const formatGSTResponse = (results, originalQuery) => {
        if (results.length === 0) {
            return `I couldn't find any matching GST rates for **"${originalQuery}"**. Please try:\n• A different HSN code\n• Different keywords from the product description`;
        }

        // Use the first result for a detailed response
        const item = results[0];
        const descriptionSnippet = item.description ? item.description.substring(0, 200).trim() + (item.description.length > 200 ? '...' : '') : 'No description available.';

        // Format the message with clear sections
        let response = `✅ **Match Found for HSN ${item.hsn}**\n\n`;
        response += `**Description:** ${descriptionSnippet}\n\n`;
        response += `**GST Rates:**\n• IGST: **${item.igst || 0}%** (Integrated GST)\n• CGST: ${item.cgst || 0}% (Central GST)\n• SGST: ${item.sgst || 0}% (State GST)`;

        if (results.length > 1) {
            response += `\n\n_I found ${results.length - 1} more results. Please refine your search for a single, exact match._`;
        }

        return response;
    };

    // Main handler for sending a message
    const handleSend = async () => {
        if (!input.trim()) return;

        const userMessage = {
            type: 'user',
            content: input,
            timestamp: new Date()
        };

        // 1. Add user message
        setMessages(prev => [...prev, userMessage]);
        const currentInput = input;
        setInput('');
        setIsTyping(true);

        // 2. Search for results
        const results = await searchGSTData(currentInput);

        // 3. Format and add bot response
        const botResponse = {
            type: 'bot',
            content: formatGSTResponse(results, currentInput), // Pass original input to format function
            timestamp: new Date()
        };

        setMessages(prev => [...prev, botResponse]);
        setIsTyping(false);
    };

    const handleKeyPress = (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    };

    // Function to render content using basic markdown principles
    const renderMessageContent = (content) => {
        return content.split('\n').map((line, idx) => {
            let renderedLine = line;
            
            // Bold
            renderedLine = renderedLine.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
            
            // Bullet points
            if (renderedLine.startsWith('• ')) {
                 return <div key={idx} className="ml-4 flex items-start"><span className="mr-2 text-indigo-500">•</span><span dangerouslySetInnerHTML={{ __html: renderedLine.substring(2) }}></span></div>;
            }
            
            // Italic/Hint
            if (renderedLine.startsWith('_') && renderedLine.endsWith('_')) {
                return <div key={idx} className="italic text-gray-500 mt-2" dangerouslySetInnerHTML={{ __html: renderedLine.replace(/_/g, '') }}></div>;
            }

            return <div key={idx} dangerouslySetInnerHTML={{ __html: renderedLine || '<br />' }}></div>;
        });
    };
    
    // --- UI RENDER START ---
    return (
        <div className="flex flex-col h-screen max-w-4xl mx-auto bg-gradient-to-br from-blue-50 to-indigo-50">
            {/* Header */}
            <div className="bg-white shadow-md p-4 border-b-2 border-indigo-500">
                <div className="flex items-center gap-3">
                    <div className="bg-indigo-600 p-2 rounded-full">
                        <Search className="w-6 h-6 text-white" />
                    </div>
                    <div>
                        <h1 className="text-xl font-bold text-gray-800">GST Rate Finder</h1>
                        <p className="text-sm text-gray-600">Search by HSN code or description</p>
                    </div>
                </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
                {messages.map((message, idx) => (
                    <div
                        key={idx}
                        className={`flex gap-3 ${message.type === 'user' ? 'flex-row-reverse' : 'flex-row'}`}
                    >
                        <div className={`flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center ${
                            message.type === 'bot' ? 'bg-indigo-600' : 'bg-gray-600'
                        }`}>
                            {message.type === 'bot' ? (
                                <Bot className="w-5 h-5 text-white" />
                            ) : (
                                <User className="w-5 h-5 text-white" />
                            )}
                        </div>
                        <div
                            className={`max-w-xl px-4 py-3 rounded-2xl ${
                                message.type === 'bot'
                                    ? 'bg-white text-gray-800 shadow-md'
                                    : 'bg-indigo-600 text-white shadow-md'
                            }`}
                        >
                            <div className="text-sm leading-relaxed whitespace-pre-wrap">
                                {/* Use dangerouslySetInnerHTML for rendered content */}
                                {renderMessageContent(message.content)}
                            </div>
                            <div className={`text-xs mt-2 ${
                                message.type === 'bot' ? 'text-gray-400' : 'text-indigo-200'
                            }`}>
                                {message.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                        </div>
                    </div>
                ))}
                
                {isTyping && (
                    <div className="flex gap-3">
                        <div className="flex-shrink-0 w-8 h-8 rounded-full bg-indigo-600 flex items-center justify-center">
                            <Bot className="w-5 h-5 text-white" />
                        </div>
                        <div className="bg-white px-4 py-3 rounded-2xl shadow-md">
                            <div className="flex gap-1">
                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                                <div className="w-2 h-2 bg-gray-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                            </div>
                        </div>
                    </div>
                )}
                <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="bg-white border-t border-gray-200 p-4">
                <div className="flex gap-2 max-w-4xl mx-auto">
                    <input
                        type="text"
                        value={input}
                        onChange={(e) => setInput(e.target.value)}
                        onKeyPress={handleKeyPress}
                        placeholder="Enter HSN code or product description..."
                        className="flex-1 px-4 py-3 border-2 border-gray-300 rounded-full focus:outline-none focus:border-indigo-500 text-gray-800"
                    />
                    <button
                        onClick={handleSend}
                        disabled={!input.trim()}
                        className="bg-indigo-600 text-white p-3 rounded-full hover:bg-indigo-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors shadow-md"
                    >
                        <Send className="w-5 h-5" />
                    </button>
                </div>
                <div className="text-xs text-gray-500 text-center mt-2">
                    Try searching: "8443" or "printing machinery"
                </div>
            </div>
        </div>
    );
}