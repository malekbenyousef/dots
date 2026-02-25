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
  const [currentQuestionId, setCurrentQuestionId] = useState(null);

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

      setTimeLeft(data.timeRemaining);

      // If the question changed, update the game state
      if (currentQuestionId !== data.currentQuestion) {
        setCurrentQuestionId(data.currentQuestion);
        setSelectedAnswer(null);
        fetchGame();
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
      setCurrentQuestionId(data.currentQuestion);

      // Handle redirects based on game status
      if (data.status === 'waiting') {
        router.push(`/game/${params.gameId}/lobby`);
        return;
      }
      if (data.status === 'completed') {
        router.push(`/game/${params.gameId}/results`);
        return;
      }

      // Check if current player has answered current question
      const currentPlayer = data.players.find(p => p.userId === session?.user?.email);
      if (currentPlayer) {
        const currentAnswer = currentPlayer.answers.find(
          a => a.questionIndex === data.currentQuestion
        );
        if (currentAnswer) {
          setSelectedAnswer(currentAnswer.answer);
        } else {
          setSelectedAnswer(null);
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
      const timerInterval = setInterval(checkTimer, 1000);
      return () => clearInterval(timerInterval);
    }
  }, [session, params.gameId]);

  const submitAnswer = async (answerIndex) => {
    if (!game || selectedAnswer !== null) return;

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

      // Show feedback toast
      if (data.isCorrect) {
        toast.success(`Correct! +${data.points} points`);
      } else {
        toast.error('Incorrect answer');
      }

      // Refresh game state to get updated scores
      fetchGame();
    } catch (error) {
      toast.error(error.message || 'Failed to submit answer');
      setSelectedAnswer(null);
    }
  };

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
  const hasAnswered = selectedAnswer !== null;
  const allPlayersAnswered = game.players.every(player => 
    player.answers.some(answer => answer.questionIndex === game.currentQuestion)
  );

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
              {!allPlayersAnswered ? (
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

                  {hasAnswered && (
                    <div className="mt-6 text-center text-sm text-gray-500">
                      Waiting for other players...
                    </div>
                  )}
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
          </div>
        </div>
      </div>
    </div>
  );
} 