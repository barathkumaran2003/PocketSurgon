// app/components/VideoPlayer.tsx
import { Ionicons } from '@expo/vector-icons';
import { useVideoPlayer, VideoView } from 'expo-video';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';

const COLORS = {
  primary: '#2563EB',
  secondary: '#7C3AED',
  accent: '#059669',
  background: '#F8FAFC',
  card: '#FFFFFF',
  text: '#1E293B',
  textSecondary: '#64748B',
  white: '#FFFFFF',
  black: '#000000',
};

// Convert Google Drive URL to direct download URL
const getDirectUrl = (driveUrl: string): string => {
  if (!driveUrl) return '';

  if (driveUrl.includes('drive.google.com')) {
    let id = '';
    const match1 = driveUrl.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (match1 && match1[1]) {
      id = match1[1];
    } else {
      const match2 = driveUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      if (match2 && match2[1]) {
        id = match2[1];
      }
    }

    if (id) {
      // Using export=media is often more reliable for streaming than export=download
      return `https://drive.google.com/uc?export=media&id=${id}`;
    }
  }

  return driveUrl;
};

interface VideoPlayerProps {
  url: string;
  title?: string;
  description?: string;
  thumbnailUrl?: string; // Future use
  autoPlay?: boolean;
  showControls?: boolean;
  height?: number;
}

export default function VideoPlayer({
  url,
  title,
  description,
  autoPlay = false,
  showControls = true,
  height = 220
}: VideoPlayerProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [isPlaying, setIsPlaying] = useState(autoPlay);
  const [didJustFinish, setDidJustFinish] = useState(false);

  const directUrl = useMemo(() => getDirectUrl(url), [url]);

  const player = useVideoPlayer(directUrl, (p) => {
    p.loop = false;
    if (autoPlay) {
      p.play();
    }
  });

  useEffect(() => {
    const subscriptions = [
      player.addListener('playingChange', (payload) => {
        // Payload can be a boolean or an object depending on version
        const newIsPlaying = typeof payload === 'boolean' ? payload : payload.isPlaying;
        setIsPlaying(newIsPlaying);
        if (newIsPlaying) setDidJustFinish(false);
      }),
      player.addListener('playToEnd', () => {
        setDidJustFinish(true);
        setIsPlaying(false);
      }),
      player.addListener('statusChange', (payload) => {
        const { status, error: playerError } = payload;
        if (status === 'loading') {
          setLoading(true);
          setError(false);
        } else if (status === 'readyToPlay') {
          setLoading(false);
          setError(false);
        } else if (status === 'error') {
          setLoading(false);
          setError(true);
          if (playerError) {
            console.error('Video Player Error:', playerError.message);
            // Handle specific Google Drive HTML redirect error
            if (playerError.message.includes('extractors') && url.includes('drive.google.com')) {
              console.warn('Note: This error usually occurs with Google Drive files > 100MB (virus scan limit).');
            }
          }
        }
      })
    ];

    return () => {
      subscriptions.forEach(s => s.remove());
    };
  }, [player]);

  const handlePlayPause = useCallback(() => {
    if (player.playing) {
      player.pause();
    } else {
      if (didJustFinish) {
        player.replay();
      }
      player.play();
      setDidJustFinish(false);
    }
  }, [player, didJustFinish]);

  const handleReplay = useCallback(() => {
    player.replay();
    player.play();
    setDidJustFinish(false);
  }, [player]);

  if (!directUrl || directUrl === '') {
    return (
      <View style={[styles.container, { height }]}>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={40} color="#DC2626" />
          <Text style={styles.errorText}>Video not available</Text>
          <Text style={styles.errorSubtextProp}>This video is currently unavailable</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {title && (
        <View style={styles.titleContainer}>
          <Text style={styles.videoTitle}>{title}</Text>
          {description && (
            <Text style={styles.videoDescription}>{description}</Text>
          )}
        </View>
      )}

      <View style={[styles.videoWrapper, { height }]}>
        <VideoView
          player={player}
          style={styles.video}
          nativeControls={showControls}
          fullscreenOptions={{
            enable: true,
          }}
          contentFit="contain"
          onFirstFrameRender={() => setLoading(false)}
        />

        {/* Custom Play/Pause Button (shows when native controls are hidden) */}
        {!showControls && !loading && !error && (
          <TouchableOpacity
            style={styles.customControl}
            onPress={handlePlayPause}
            activeOpacity={0.7}
            accessibilityLabel={isPlaying ? "Pause video" : "Play video"}
            accessibilityRole="button"
          >
            <View style={styles.playButton}>
              <Ionicons
                name={isPlaying ? "pause" : "play"}
                size={36}
                color={COLORS.white}
              />
            </View>
          </TouchableOpacity>
        )}

        {/* Loading Overlay */}
        {loading && (
          <View style={styles.loadingOverlay}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.loadingText}>Loading video...</Text>
          </View>
        )}

        {/* Error Overlay */}
        {error && (
          <View style={styles.errorOverlay}>
            <Ionicons name="cloud-offline" size={40} color="#DC2626" />
            <Text style={styles.errorText}>Failed to load video</Text>
            <Text style={styles.errorSubtext}>
              Please check your internet connection
            </Text>
            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => {
                setError(false);
                setLoading(true);
                player.replay();
                player.play();
              }}
              accessibilityLabel="Retry loading video"
              accessibilityRole="button"
            >
              <Ionicons name="refresh" size={20} color={COLORS.white} />
              <Text style={styles.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Replay Button when video ends */}
        {didJustFinish && (
          <View style={styles.endOverlay}>
            <TouchableOpacity
              style={styles.replayButton}
              onPress={handleReplay}
              accessibilityLabel="Replay video"
              accessibilityRole="button"
            >
              <Ionicons name="reload" size={28} color={COLORS.white} />
              <Text style={styles.replayText}>Replay</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* Video Info Footer */}
      <View style={styles.videoInfo}>
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Ionicons
              name={loading ? "sync" : error ? "alert-circle" : "checkmark-circle"}
              size={14}
              color={loading ? COLORS.primary : error ? "#DC2626" : COLORS.accent}
            />
            <Text style={styles.statText}>
              {loading ? "Buffering..." : error ? "Error" : didJustFinish ? "Finished" : "Ready"}
            </Text>
          </View>
          <Text style={styles.videoNote}>
            {showControls ? "Native Controls" : "Tap to Play/Pause"} • {isPlaying ? "Playing" : "Paused"}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    overflow: 'hidden',
    marginVertical: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  titleContainer: {
    padding: 16,
    paddingBottom: 12,
  },
  videoTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: COLORS.text,
    marginBottom: 4,
  },
  videoDescription: {
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  videoWrapper: {
    position: 'relative',
    backgroundColor: COLORS.black,
  },
  video: {
    width: '100%',
    height: '100%',
  },
  customControl: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  playButton: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
  },
  loadingText: {
    color: COLORS.white,
    marginTop: 12,
    fontSize: 14,
  },
  errorOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    zIndex: 30,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
    backgroundColor: COLORS.card,
  },
  errorText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
    marginTop: 12,
    textAlign: 'center',
  },
  errorSubtext: {
    color: '#CBD5E1',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  errorSubtextProp: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    marginTop: 16,
    gap: 8,
  },
  retryText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
  },
  endOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 40,
  },
  replayButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(37, 99, 235, 0.9)',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 25,
    gap: 8,
  },
  replayText: {
    color: COLORS.white,
    fontSize: 16,
    fontWeight: '600',
  },
  videoInfo: {
    padding: 12,
    backgroundColor: 'rgba(37, 99, 235, 0.03)',
    borderTopWidth: 1,
    borderTopColor: 'rgba(0, 0, 0, 0.05)',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  statText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  videoNote: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
});
