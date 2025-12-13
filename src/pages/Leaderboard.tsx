import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Trophy, Medal, Crown, Globe, Calendar, Target, User, TrendingUp, Swords } from 'lucide-react';

interface LeaderboardEntry {
  rank: number;
  userId: string;
  hunterName: string;
  level: number;
  totalXp: number;
  playerRank: string;
  power: number;
  isCurrentUser: boolean;
}

const RANK_COLORS: Record<string, string> = {
  'E-Rank': 'bg-gray-500/20 text-gray-300 border-gray-500/50',
  'D-Rank': 'bg-green-500/20 text-green-300 border-green-500/50',
  'C-Rank': 'bg-blue-500/20 text-blue-300 border-blue-500/50',
  'B-Rank': 'bg-purple-500/20 text-purple-300 border-purple-500/50',
  'A-Rank': 'bg-orange-500/20 text-orange-300 border-orange-500/50',
  'S-Rank': 'bg-red-500/20 text-red-300 border-red-500/50',
};

const RANK_ORDER = ['E-Rank', 'D-Rank', 'C-Rank', 'B-Rank', 'A-Rank', 'S-Rank'];

type SortBy = 'level' | 'xp' | 'power';
type LeaderboardType = 'global' | 'weekly' | 'rank';

const Leaderboard = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [leaderboardType, setLeaderboardType] = useState<LeaderboardType>('global');
  const [sortBy, setSortBy] = useState<SortBy>('level');
  const [selectedRank, setSelectedRank] = useState<string>('E-Rank');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [userPosition, setUserPosition] = useState<number | null>(null);

  useEffect(() => {
    fetchLeaderboard();
  }, [leaderboardType, sortBy, selectedRank, user]);

  const fetchLeaderboard = async () => {
    setLoading(true);
    try {
      // Fetch public profiles first
      const { data: publicProfiles, error: profilesError } = await supabase
        .from('profiles')
        .select('user_id, hunter_name')
        .eq('is_public', true);

      if (profilesError) {
        console.error('Error fetching profiles:', profilesError);
        return;
      }

      const publicUserIds = publicProfiles?.map(p => p.user_id) || [];
      
      if (publicUserIds.length === 0) {
        setEntries([]);
        setUserPosition(null);
        setLoading(false);
        return;
      }

      // Build query for player stats of public users
      let query = supabase
        .from('player_stats')
        .select('user_id, level, total_xp, rank, strength, agility, intelligence, vitality, sense')
        .in('user_id', publicUserIds);

      // Filter by rank for rank-based leaderboard
      if (leaderboardType === 'rank') {
        query = query.eq('rank', selectedRank);
      }

      // Sort by selected metric
      switch (sortBy) {
        case 'level':
          query = query.order('level', { ascending: false }).order('total_xp', { ascending: false });
          break;
        case 'xp':
          query = query.order('total_xp', { ascending: false });
          break;
        case 'power':
          query = query.order('total_xp', { ascending: false });
          break;
      }

      query = query.limit(100);

      const { data, error } = await query;

      if (error) {
        console.error('Error fetching leaderboard:', error);
        return;
      }

      // Create a map of user_id to hunter_name
      const profileMap = new Map(publicProfiles?.map(p => [p.user_id, p.hunter_name]) || []);

      // Transform and calculate power
      let leaderboardData: LeaderboardEntry[] = (data || []).map((entry, index) => {
        const power = entry.strength + entry.agility + entry.intelligence + entry.vitality + entry.sense;
        return {
          rank: index + 1,
          userId: entry.user_id,
          hunterName: profileMap.get(entry.user_id) || 'Unknown Hunter',
          level: entry.level,
          totalXp: entry.total_xp,
          playerRank: entry.rank,
          power,
          isCurrentUser: user?.id === entry.user_id,
        };
      });

      // Sort by power if that's the selected metric
      if (sortBy === 'power') {
        leaderboardData.sort((a, b) => b.power - a.power);
        leaderboardData = leaderboardData.map((entry, index) => ({
          ...entry,
          rank: index + 1,
        }));
      }

      setEntries(leaderboardData);

      // Find current user's position
      const userEntry = leaderboardData.find(e => e.isCurrentUser);
      setUserPosition(userEntry?.rank || null);

    } catch (err) {
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
  };

  const getRankIcon = (position: number) => {
    switch (position) {
      case 1:
        return <Crown className="h-5 w-5 text-yellow-400" />;
      case 2:
        return <Medal className="h-5 w-5 text-gray-300" />;
      case 3:
        return <Medal className="h-5 w-5 text-amber-600" />;
      default:
        return <span className="text-muted-foreground font-mono w-5 text-center">{position}</span>;
    }
  };

  const getPositionStyle = (position: number) => {
    switch (position) {
      case 1:
        return 'bg-gradient-to-r from-yellow-500/20 to-yellow-600/10 border-yellow-500/50';
      case 2:
        return 'bg-gradient-to-r from-gray-400/20 to-gray-500/10 border-gray-400/50';
      case 3:
        return 'bg-gradient-to-r from-amber-600/20 to-amber-700/10 border-amber-600/50';
      default:
        return 'bg-card/50 border-border/50';
    }
  };

  const getSortLabel = (sort: SortBy) => {
    switch (sort) {
      case 'level':
        return 'Level';
      case 'xp':
        return 'Total XP';
      case 'power':
        return 'Power';
    }
  };

  return (
    <>
      <main className="md:pl-[70px] pt-16 pb-8 px-4 min-h-screen">

        <div className="max-w-4xl mx-auto space-y-6">
          {/* Header */}
          <div className="text-center space-y-2">
            <div className="flex items-center justify-center gap-3">
              <Trophy className="h-8 w-8 text-primary" />
              <h1 className="text-3xl md:text-4xl font-bold bg-gradient-to-r from-primary to-secondary bg-clip-text text-transparent font-cinzel">
                Hunter Rankings
              </h1>
              <Trophy className="h-8 w-8 text-primary" />
            </div>
            <p className="text-muted-foreground">
              Compete with hunters worldwide and prove your strength
            </p>
          </div>

          {/* User's Current Position */}
          {user && userPosition && (
            <Card className="border-primary/30 bg-primary/5">
              <CardContent className="py-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <User className="h-5 w-5 text-primary" />
                  <span className="text-muted-foreground">Your Position</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-lg font-bold border-primary text-primary">
                    #{userPosition}
                  </Badge>
                  <span className="text-sm text-muted-foreground">of {entries.length}</span>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Leaderboard Tabs */}
          <Tabs value={leaderboardType} onValueChange={(v) => setLeaderboardType(v as LeaderboardType)}>
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="global" className="flex items-center gap-2">
                <Globe className="h-4 w-4" />
                <span className="hidden sm:inline">Global</span>
              </TabsTrigger>
              <TabsTrigger value="weekly" className="flex items-center gap-2">
                <Calendar className="h-4 w-4" />
                <span className="hidden sm:inline">Weekly</span>
              </TabsTrigger>
              <TabsTrigger value="rank" className="flex items-center gap-2">
                <Target className="h-4 w-4" />
                <span className="hidden sm:inline">By Rank</span>
              </TabsTrigger>
            </TabsList>

            {/* Controls */}
            <div className="flex flex-wrap gap-4 mt-4">
              <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortBy)}>
                <SelectTrigger className="w-[140px]">
                  <TrendingUp className="h-4 w-4 mr-2" />
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="level">Level</SelectItem>
                  <SelectItem value="xp">Total XP</SelectItem>
                  <SelectItem value="power">Power</SelectItem>
                </SelectContent>
              </Select>

              {leaderboardType === 'rank' && (
                <Select value={selectedRank} onValueChange={setSelectedRank}>
                  <SelectTrigger className="w-[140px]">
                    <Swords className="h-4 w-4 mr-2" />
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {RANK_ORDER.map((rank) => (
                      <SelectItem key={rank} value={rank}>{rank}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Leaderboard Content */}
            <TabsContent value={leaderboardType} className="mt-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg flex items-center gap-2">
                    {leaderboardType === 'global' && (
                      <>
                        <Globe className="h-5 w-5 text-primary" />
                        All-Time Rankings
                      </>
                    )}
                    {leaderboardType === 'weekly' && (
                      <>
                        <Calendar className="h-5 w-5 text-primary" />
                        Weekly Rankings
                        <Badge variant="secondary" className="ml-2">Resets Monday</Badge>
                      </>
                    )}
                    {leaderboardType === 'rank' && (
                      <>
                        <Target className="h-5 w-5 text-primary" />
                        {selectedRank} Hunters
                      </>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  {loading ? (
                    <div className="space-y-2 p-4">
                      {[...Array(10)].map((_, i) => (
                        <Skeleton key={i} className="h-14 w-full" />
                      ))}
                    </div>
                  ) : entries.length === 0 ? (
                    <div className="text-center py-12 text-muted-foreground">
                      <Trophy className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <p>No hunters found</p>
                      <p className="text-sm">Be the first to claim the throne!</p>
                    </div>
                  ) : (
                    <div className="divide-y divide-border/50">
                      {entries.map((entry) => (
                        <div
                          key={entry.userId}
                          className={`flex items-center gap-4 p-4 transition-colors hover:bg-accent/50 ${
                            entry.isCurrentUser ? 'bg-primary/10 border-l-2 border-l-primary' : ''
                          } ${getPositionStyle(entry.rank)}`}
                        >
                          {/* Position */}
                          <div className="flex items-center justify-center w-8">
                            {getRankIcon(entry.rank)}
                          </div>

                          {/* Hunter Info */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className={`font-semibold truncate ${entry.isCurrentUser ? 'text-primary' : ''}`}>
                                {entry.hunterName}
                              </span>
                              {entry.isCurrentUser && (
                                <Badge variant="outline" className="text-xs border-primary text-primary">
                                  You
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2 mt-1">
                              <Badge variant="outline" className={`text-xs ${RANK_COLORS[entry.playerRank] || ''}`}>
                                {entry.playerRank}
                              </Badge>
                            </div>
                          </div>

                          {/* Stats */}
                          <div className="text-right space-y-1">
                            <div className="font-bold text-lg">
                              {sortBy === 'level' && `Lv. ${entry.level}`}
                              {sortBy === 'xp' && `${entry.totalXp.toLocaleString()} XP`}
                              {sortBy === 'power' && `${entry.power.toLocaleString()}`}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {sortBy !== 'level' && `Lv. ${entry.level}`}
                              {sortBy === 'level' && `${entry.totalXp.toLocaleString()} XP`}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Call to Action for non-logged users */}
          {!user && (
            <Card className="border-primary/30 bg-gradient-to-r from-primary/10 to-secondary/10">
              <CardContent className="py-6 text-center space-y-4">
                <Trophy className="h-12 w-12 mx-auto text-primary" />
                <div>
                  <h3 className="text-xl font-bold mb-2">Join the Rankings!</h3>
                  <p className="text-muted-foreground mb-4">
                    Create an account to track your progress and compete with hunters worldwide.
                  </p>
                  <button
                    onClick={() => navigate('/auth')}
                    className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-semibold hover:bg-primary/90 transition-colors"
                  >
                    Begin Your Awakening
                  </button>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>
    </>
  );
};

export default Leaderboard;
