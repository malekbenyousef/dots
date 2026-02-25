'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import toast from 'react-hot-toast';
import { motion, AnimatePresence } from 'framer-motion';

export default function GamePage({ params }) {
  const router = useRouter();
  const { data: session } = useSession();
  const [game, setGame] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [hasAnswered, setHasAnswered] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [transitionTimeout, setTransitionTimeout] = useState(null);

  const checkTimer = async () => {
    try {
      const response = await fetch(`/api/games/${params.gameId}/timer`);
      const data = await response.json();
      
      if (!response.ok) throw new Error(data.error);

      // If game status changed, handle accordingly
      if (data.status === 'completed') {
        router.push(`/game/${params.gameId}/results`);
        return;
      }

      // Update time remaining
      setTimeLeft(data.timeRemaining);

      // If question changed, show leaderboard briefly then transition to next question
      if (game && data.currentQuestion !== game.currentQuestion) {
        setShowLeaderboard(true);
        
        // Clear any existing transition timeout
        if (transitionTimeout) {
          clearTimeout(transitionTimeout);
        }

        // Set a timeout to transition to the next question after 3 seconds
        const timeout = setTimeout(() => {
          setSelectedAnswer(null);
          setHasAnswered(false);
          setShowLeaderboard(false);
          fetchGame();
        }, 3000);
        
        setTransitionTimeout(timeout);
      }
    } catch (error) {
      console.error('Error checking timer:', error);
    }
  };

  const fetchGame = async () => {
    try {
      const response = await fetch(`/api/games/${params.gameId}`);
      const data = await response.json();
      
      if (!response.ok) throw new Error(data.error);
      
      setGame(data);

      // If game hasn't started, redirect to lobby
      if (data.status === 'waiting') {
        router.push(`/game/${params.gameId}/lobby`);
        return;
      }

      // If game is completed, redirect to results
      if (data.status === 'completed') {
        router.push(`/game/${params.gameId}/results`);
        return;
      }

      // Check if current player has answered current question
      const currentPlayer = data.players.find(p => p.userId === session?.user?.email);
      if (currentPlayer) {
        const hasAnswered = currentPlayer.answers.some(
          a => a.questionIndex === data.currentQuestion
        );
        setHasAnswered(hasAnswered);
        // Only show leaderboard if we're not transitioning between questions
        if (hasAnswered && !transitionTimeout) {
          setShowLeaderboard(true);
        }
      }
    } catch (error) {
      toast.error(error.message || 'Failed to fetch game');
      router.push('/lobby');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (session) {
      fetchGame();
      
      // Set up timer check interval
      const timerInterval = setInterval(checkTimer, 1000);
      
      // Cleanup intervals and timeouts
      return () => {
        clearInterval(timerInterval);
        if (transitionTimeout) {
          clearTimeout(transitionTimeout);
        }
      };
    }
  }, [session, params.gameId]);

  const submitAnswer = async (answerIndex) => {
    if (!game || hasAnswered) return;

    try {
      const response = await fetch(`/api/games/${params.gameId}/answer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          questionIndex: game.currentQuestion,
          answer: answerIndex,
        }),
      });

      const data = await response.json();
      
      if (!response.ok) throw new Error(data.error);

      setSelectedAnswer(answerIndex);
      setHasAnswered(true);
      setShowLeaderboard(true);

      // Show feedback toast
      if (data.isCorrect) {
        toast.success(`Correct! +${data.points} points`);
      } else {
        toast.error('Incorrect answer');
      }

      // If question changed, handle transition
      if (data.nextQuestion !== game.currentQuestion) {
        // Clear any existing transition timeout
        if (transitionTimeout) {
          clearTimeout(transitionTimeout);
        }

        // Set a timeout to transition to the next question after 3 seconds
        const timeout = setTimeout(() => {
          setSelectedAnswer(null);
          setHasAnswered(false);
          setShowLeaderboard(false);
          fetchGame();
        }, 3000);
        
        setTransitionTimeout(timeout);
      }
    } catch (error) {
      toast.error(error.message || 'Failed to submit answer');
      setSelectedAnswer(null);
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (transitionTimeout) {
        clearTimeout(transitionTimeout);
      }
    };
  }, []);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-xl">Loading...</div>
      </div>
    );
  }

  if (!game) {
    return null;
  }

  const currentQuestion = game.questions[game.currentQuestion];

  return (
    <div className="min-h-screen bg-gray-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-3xl mx-auto">
        <div className="bg-white shadow sm:rounded-lg">
          <div className="px-4 py-5 sm:p-6">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-medium text-gray-900">
                Question {game.currentQuestion + 1} of {game.questions.length}
              </h3>
              <div className="text-sm font-medium text-gray-500">
                Time left: {timeLeft}s
              </div>
            </div>

            <AnimatePresence mode="wait">
              {!showLeaderboard ? (
                <motion.div
                  key="question"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="space-y-4"
                >
                  <h4 className="text-xl font-medium text-gray-900 mb-4">
                    {currentQuestion.question}
                  </h4>

                  <div className="space-y-3">
                    {currentQuestion.options.map((option, index) => (
                      <button
                        key={index}
                        onClick={() => submitAnswer(index)}
                        disabled={hasAnswered}
                        className={`w-full text-left px-4 py-3 rounded-lg border ${
                          selectedAnswer === index
                            ? 'border-indigo-500 bg-indigo-50'
                            : 'border-gray-300 hover:border-indigo-500'
                        } ${hasAnswered ? 'cursor-not-allowed' : 'cursor-pointer'}`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="leaderboard"
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -20 }}
                  className="space-y-4"
                >
                  <h4 className="text-xl font-medium text-gray-900 mb-4">
                    Current Standings
                  </h4>

                  <div className="space-y-3">
                    {[...game.players]
                      .sort((a, b) => b.score - a.score)
                      .map((player, index) => (
                        <div
                          key={player.userId}
                          className="flex justify-between items-center p-3 bg-gray-50 rounded-lg"
                        >
                          <div className="flex items-center">
                            <span className="text-lg font-medium mr-3">
                              #{index + 1}
                            </span>
                            <span>{player.username}</span>
                          </div>
                          <span className="font-medium">{player.score} pts</span>
                        </div>
                      ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {hasAnswered && !showLeaderboard && (
              <div className="mt-6 text-center text-sm text-gray-500">
                Waiting for other players...
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
} 