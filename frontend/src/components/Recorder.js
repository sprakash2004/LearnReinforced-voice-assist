import React, { useState, useEffect } from 'react';
import SpeechRecognition, { useSpeechRecognition } from 'react-speech-recognition';
import KeyboardVoiceIcon from '@mui/icons-material/KeyboardVoice';
import MicOffIcon from '@mui/icons-material/MicOff';
import SendIcon from '@mui/icons-material/Send';
import DeleteIcon from '@mui/icons-material/Delete';
import StopIcon from '@mui/icons-material/Stop';
import CircularProgress from '@mui/material/CircularProgress';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import Box from '@mui/material/Box';
import Alert from '@mui/material/Alert';
import Divider from '@mui/material/Divider';
import axios from 'axios';
import './Recorder.css';
const Recorder = () => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [responseText, setResponseText] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [conversation, setConversation] = useState([]);

  // Voice commands
  const commands = [
    {
      command: ['delete', 'clear'],
      callback: () => handleDelete()
    },
    {
      command: ['send', 'submit'],
      callback: () => handleSendTranscript()
    },
    {
      command: 'stop',
      callback: () => stopSpeaking()
    }
  ];

  const {
    transcript,
    listening,
    resetTranscript,
    browserSupportsSpeechRecognition
  } = useSpeechRecognition({ commands });

  // Initialize speech synthesis voices
  useEffect(() => {
    // Load voices
    const loadVoices = () => {
      window.speechSynthesis.getVoices();
    };
    
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;

    return () => {
      window.speechSynthesis.cancel();
    };
  }, []);

  // Auto-stop listening after 5 seconds of silence
  useEffect(() => {
    let timeout;
    if (listening && transcript) {
      timeout = setTimeout(() => {
        SpeechRecognition.stopListening();
      }, 5000);
    }
    return () => clearTimeout(timeout);
  }, [listening, transcript]);

  const startListening = () => {
    setError(null);
    stopSpeaking();
    SpeechRecognition.startListening({ 
      continuous: true, 
      language: 'en-US' 
    });
  };

  const stopListening = () => {
    SpeechRecognition.stopListening();
  };

  const handleDelete = () => {
    resetTranscript();
    setError(null);
    setResponseText('');
    setConversation([]);
    stopSpeaking();
  };

  const stopSpeaking = () => {
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
    }
  };

  // Text-to-Speech function
  const speakText = (text) => {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) {
        setError('Text-to-speech is not supported in your browser');
        resolve();
        return;
      }

      // Stop any ongoing speech
      window.speechSynthesis.cancel();
      
      const utterance = new SpeechSynthesisUtterance(text);
      
      // Configure voice settings
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.volume = 1.0;
      
      // Select a good voice
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice = voices.find(voice => 
        voice.lang === 'en-US' && voice.name.includes('Google')
      ) || voices.find(voice => 
        voice.lang === 'en-US'
      ) || voices[0];
      
      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }
      
      utterance.onstart = () => setIsSpeaking(true);
      utterance.onend = () => {
        setIsSpeaking(false);
        resolve();
      };
      utterance.onerror = (event) => {
        console.error('Speech error:', event);
        setIsSpeaking(false);
        resolve();
      };
      
      window.speechSynthesis.speak(utterance);
    });
  };

  const handleSendTranscript = async () => {
    if (!transcript || transcript.trim().length === 0) {
      setError('Please say something before sending');
      return;
    }

    const userMessage = transcript.trim();
    setIsLoading(true);
    setError(null);
    setResponseText('');
    
    // Add user message to conversation
    setConversation(prev => [...prev, { type: 'user', text: userMessage }]);
    
    // Clear transcript immediately after sending
    resetTranscript();

    try {
      const response = await axios.post('http://localhost:3000/', 
        { text: userMessage }, 
        { timeout: 30000 }
      );

      if (response.data.success && response.data.text) {
        const aiResponse = response.data.text;
        setResponseText(aiResponse);
        
        // Add AI response to conversation
        setConversation(prev => [...prev, { type: 'ai', text: aiResponse }]);
        
        // Speak the response
        await speakText(aiResponse);
      } else {
        throw new Error('Invalid response from server');
      }
    } catch (error) {
      console.error('Error:', error);
      const errorMessage = error.response?.data?.error || 'Failed to get response. Please try again.';
      setError(errorMessage);
      setConversation(prev => [...prev, { type: 'error', text: errorMessage }]);
    } finally {
      setIsLoading(false);
    }
  };

  if (!browserSupportsSpeechRecognition) {
    return (
      <Paper elevation={3} sx={{ p: 4, textAlign: 'center' }}>
        <Typography variant="h6" color="error">
          Browser doesn't support speech recognition.
        </Typography>
        <Typography variant="body2" sx={{ mt: 2 }}>
          Please use Chrome, Edge, or Safari.
        </Typography>
      </Paper>
    );
  }

  return (
    <Paper elevation={3} sx={{ p: 4, width: '700px', maxWidth: '95vw' }}>
      <Box display="flex" flexDirection="column" alignItems="center" gap={3}>
        {/* Header */}
        <Box textAlign="center">
          <Typography variant="h4" component="h1" gutterBottom sx={{ fontWeight: 'bold' }}>
            LearnReinforced AI assistant
          </Typography>
          <Typography variant="subtitle1" color="textSecondary">
            Ask any topic..
          </Typography>
        </Box>

        {/* Status Indicator */}
        <Box display="flex" alignItems="center" gap={2}>
          <Box display="flex" alignItems="center" gap={1}>
            <Box
              sx={{
                width: 10,
                height: 10,
                borderRadius: '50%',
                backgroundColor: listening ? '#4caf50' : '#757575',
                animation: listening ? 'pulse 1.5s infinite' : 'none'
              }}
            />
            <Typography variant="body2" color="textSecondary">
              {listening ? 'Listening' : 'Microphone Off'}
            </Typography>
          </Box>
          {isSpeaking && (
            <Box display="flex" alignItems="center" gap={1}>
              <Box
                sx={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  backgroundColor: '#ff9800',
                  animation: 'pulse 1.5s infinite'
                }}
              />
              <Typography variant="body2" color="textSecondary">
                Speaking
              </Typography>
            </Box>
          )}
        </Box>

        {/* Microphone Button */}
        <Box 
          onClick={listening ? stopListening : startListening}
          sx={{
            cursor: 'pointer',
            transition: 'all 0.3s ease',
            transform: listening ? 'scale(1.1)' : 'scale(1)',
            '&:hover': {
              transform: listening ? 'scale(1.15)' : 'scale(1.05)'
            },
            '&:active': {
              transform: 'scale(0.95)'
            }
          }}
        >
          {listening ? (
            <KeyboardVoiceIcon 
              sx={{ 
                fontSize: 100, 
                color: '#4caf50',
                filter: 'drop-shadow(0 0 20px rgba(76, 175, 80, 0.5))'
              }} 
            />
          ) : (
            <MicOffIcon 
              sx={{ 
                fontSize: 100, 
                color: '#757575',
                '&:hover': {
                  color: '#616161'
                }
              }} 
            />
          )}
        </Box>

        {/* Current Transcript */}
        {transcript && (
          <Paper 
            variant="outlined" 
            sx={{ 
              p: 2, 
              width: '100%',
              backgroundColor: '#f5f5f5',
              border: '2px solid #4caf50'
            }}
          >
            <Typography variant="subtitle2" color="primary" gutterBottom>
              You're saying:
            </Typography>
            <Typography variant="body1">
              {transcript}
            </Typography>
          </Paper>
        )}

        {/* Conversation History */}
        {conversation.length > 0 && (
          <Box sx={{ width: '100%', maxHeight: 300, overflow: 'auto' }}>
            <Divider sx={{ mb: 2 }}>
              <Typography variant="caption" color="textSecondary">
                Conversation
              </Typography>
            </Divider>
            {conversation.map((msg, index) => (
              <Paper
                key={index}
                variant="outlined"
                sx={{
                  p: 1.5,
                  mb: 1,
                  backgroundColor: 
                    msg.type === 'user' ? '#e3f2fd' : 
                    msg.type === 'ai' ? '#f3e5f5' : 
                    '#ffebee',
                  borderLeft: `4px solid ${
                    msg.type === 'user' ? '#2196f3' : 
                    msg.type === 'ai' ? '#9c27b0' : 
                    '#f44336'
                  }`
                }}
              >
                <Typography variant="caption" color="textSecondary">
                  {msg.type === 'user' ? 'You' : msg.type === 'ai' ? 'AI' : 'Error'}
                </Typography>
                <Typography variant="body2">
                  {msg.text}
                </Typography>
              </Paper>
            ))}
          </Box>
        )}

        {/* Action Buttons */}
        <Box display="flex" gap={2} flexWrap="wrap" justifyContent="center">
          <Button
            variant="contained"
            color="primary"
            startIcon={isLoading ? <CircularProgress size={20} color="inherit" /> : <SendIcon />}
            onClick={handleSendTranscript}
            disabled={!transcript || isLoading}
          >
            {isLoading ? 'Processing...' : 'Send'}
          </Button>
          
          {isSpeaking && (
            <Button
              variant="contained"
              color="warning"
              startIcon={<StopIcon />}
              onClick={stopSpeaking}
            >
              Stop Speaking
            </Button>
          )}
          
          <Button
            variant="outlined"
            color="secondary"
            startIcon={<DeleteIcon />}
            onClick={handleDelete}
            disabled={!transcript && conversation.length === 0}
          >
            Clear All
          </Button>
        </Box>

        {/* Error Display */}
        {error && (
          <Alert severity="error" sx={{ width: '100%' }} onClose={() => setError(null)}>
            {error}
          </Alert>
        )}

        {/* Instructions */}
        <Box sx={{ width: '100%', mt: 2 }}>
          <Divider />
          <Typography variant="caption" color="textSecondary" align="center" component="div" sx={{ mt: 2 }}>
            <strong>Voice Commands:</strong> "send" to submit • "clear" to delete • "stop" to stop speaking
            <br />
            Click the microphone to start/stop listening
          </Typography>
        </Box>
      </Box>

      {/* CSS Animation */}
      <style jsx>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </Paper>
  );
};

export default Recorder;