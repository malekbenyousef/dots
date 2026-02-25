import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '../../auth/[...nextauth]/route';
import connectDB from '@/lib/db/mongodb';
import { Game } from '@/lib/models/Game';

interface GamePlayer {
  userId: string;
  username: string;
  score: number;
  answers: Array<{
    questionIndex: number;
    answer: number;
    timeSpent: number;
  }>;
}

export async function GET(
  req: Request,
  { params }: { params: { gameId: string } }
) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.email) {
      return NextResponse.json(
        { error: 'Unauthorized - User email required' },
        { status: 401 }
      );
    }

    const userEmail = session.user.email;
    console.log('Fetching game:', { gameId: params.gameId });

    await connectDB();

    const game = await Game.findOne({ gameId: params.gameId });

    if (!game) {
      console.log('Game not found:', { gameId: params.gameId });
      return NextResponse.json(
        { error: 'Game not found' },
        { status: 404 }
      );
    }

    // Check if user is part of the game
    const isPlayerInGame = game.players.some(
      (player: GamePlayer) => player.userId === userEmail
    );
    const isHost = game.host === userEmail;

    if (!isPlayerInGame && !isHost) {
      console.log('User not authorized for game:', {
        gameId: params.gameId,
        userEmail
      });
      return NextResponse.json(
        { error: 'You are not part of this game' },
        { status: 403 }
      );
    }

    console.log('Game fetched successfully:', {
      gameId: game.gameId,
      status: game.status,
      playerCount: game.players.length
    });

    return NextResponse.json(game);
  } catch (error) {
    console.error('Error fetching game:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch game' },
      { status: 500 }
    );
  }
}

export async function POST(
  req: Request,
  { params }: { params: { gameId: string } }
) {
  try {
    const session = await getServerSession();
    
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    await connectDB();

    const game = await Game.findOne({ gameId: params.gameId });

    if (!game) {
      return NextResponse.json(
        { error: 'Game not found' },
        { status: 404 }
      );
    }

    // Check if user is already in the game
    const isPlayer = game.players.some(
      (player) => player.user.toString() === session.user.id
    );

    if (!isPlayer) {
      game.players.push({
        user: session.user.id,
        score: 0,
        answers: [],
      });
      await game.save();
    }

    return NextResponse.json({
      message: 'Joined game successfully',
    });
  } catch (error) {
    console.error('Error joining game:', error);
    return NextResponse.json(
      { error: 'Failed to join game' },
      { status: 500 }
    );
  }
} 