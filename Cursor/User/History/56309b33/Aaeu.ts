import { NextResponse } from 'next/server';
import connectDB from '@/lib/db/mongodb';
import { Game } from '@/lib/models/Game';

interface Player {
  userId: string;
  username: string;
  score: number;
  answers: Array<{
    questionIndex: number;
    answer: number;
    isCorrect: boolean;
    timeSpent: number;
    points: number;
  }>;
}

export async function GET(
  req: Request,
  { params }: { params: { gameId: string } }
) {
  try {
    await connectDB();

    const game = await Game.findOne({ gameId: params.gameId });

    if (!game || game.status !== 'in-progress') {
      return NextResponse.json({
        status: game?.status || 'not-found',
        currentQuestion: game?.currentQuestion || 0
      });
    }

    const currentTime = new Date();
    const startTime = new Date(game.startTime);
    const timePerQuestion = game.settings.timePerQuestion * 1000; // Convert to milliseconds
    const totalElapsedTime = currentTime.getTime() - startTime.getTime();
    const currentQuestionNumber = Math.floor(totalElapsedTime / timePerQuestion);
    const shouldBeOnQuestion = Math.min(currentQuestionNumber, game.questions.length);

    // If we should be on a later question than we are, update unanswered players and advance
    if (shouldBeOnQuestion > game.currentQuestion) {
      // Process unanswered players for the current question
      const playersToUpdate = game.players.filter((p: Player) => 
        !p.answers.some((a: { questionIndex: number }) => a.questionIndex === game.currentQuestion)
      );

      // Record timeout answers for players who haven't answered
      for (const player of playersToUpdate) {
        player.answers.push({
          questionIndex: game.currentQuestion,
          answer: -1, // Indicate timeout
          isCorrect: false,
          timeSpent: game.settings.timePerQuestion,
          points: 0
        });
      }

      // Move to next question or end game
      if (shouldBeOnQuestion >= game.questions.length) {
        game.status = 'completed';
        game.endTime = currentTime;
      } else {
        game.currentQuestion = shouldBeOnQuestion;
      }

      await game.save();
    }

    // Calculate time remaining for current question
    const currentQuestionElapsed = totalElapsedTime - (game.currentQuestion * timePerQuestion);
    const timeRemaining = Math.max(0, timePerQuestion - currentQuestionElapsed);

    return NextResponse.json({
      status: game.status,
      currentQuestion: game.currentQuestion,
      timeRemaining: Math.ceil(timeRemaining / 1000), // Convert to seconds
      shouldBeOnQuestion,
      totalQuestions: game.questions.length
    });
  } catch (error) {
    console.error('Error checking game timer:', error);
    return NextResponse.json(
      { error: 'Failed to check game timer' },
      { status: 500 }
    );
  }
} 