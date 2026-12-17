// src/components/VideoPlayer.js — coach and machine videos: YouTube / Vimeo links play in their
// embed player; uploaded files (.mp4, .mov…) play natively.
import { useState } from 'react';
import { Image, Linking, Platform, Pressable, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useVideoPlayer, VideoView } from 'expo-video';
import { embedUrl, isVideoFile } from '../utils/video';
import { PORTAL_SITE } from '../config';
import { Icon, Txt, LinkText, C, R } from '../ui';
import { tl } from '../i18n';

function FilePlayer({ url }) {
  const player = useVideoPlayer(url, (p) => { p.loop = false; });
  return <VideoView player={player} style={{ width: '100%', height: '100%' }} nativeControls contentFit="contain" allowsFullscreen />;
}

export default function VideoPlayer({ url, thumbnail, autoplay = false, style }) {
  const [play, setPlay] = useState(autoplay);
  const embed = embedUrl(url, { autoplay: true });
  const file = !embed && (isVideoFile(url) || /\/media\/|cloudinary|amazonaws|blob\.vercel/i.test(url || ''));
  const box = [{ width: '100%', aspectRatio: 16 / 9, backgroundColor: '#000', borderRadius: R.xl, overflow: 'hidden' }, style];

  if (!url) return null;
  if (!embed && !file) {
    return <LinkText onPress={() => Linking.openURL(url)}>{tl('Open video')}</LinkText>;
  }
  if (!play) {
    return (
      <Pressable onPress={() => setPlay(true)} style={box} accessibilityLabel={tl('Play video')}>
        {thumbnail ? <Image source={{ uri: thumbnail }} style={{ width: '100%', height: '100%', opacity: 0.75 }} resizeMode="cover" /> : null}
        <View style={{ position: 'absolute', inset: 0, top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: C.primaryContainer, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="play-arrow" size={40} color="#fff" />
          </View>
        </View>
      </Pressable>
    );
  }
  if (embed) {
    if (Platform.OS === 'web') return <View style={box}><iframe title="video" src={embed} style={{ width: '100%', height: '100%', border: 0 }} allow="autoplay; fullscreen; encrypted-media" allowFullScreen /></View>;
    const html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;background:#000;height:100%}iframe{border:0;width:100%;height:100%}</style></head><body><iframe src="${embed}" allow="autoplay; fullscreen; encrypted-media; picture-in-picture" allowfullscreen></iframe></body></html>`;
    return (
      <View style={box}>
        <WebView source={{ html, baseUrl: PORTAL_SITE }} originWhitelist={['*']} allowsFullscreenVideo allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false} javaScriptEnabled style={{ backgroundColor: '#000' }} />
      </View>
    );
  }
  return <View style={box}><FilePlayer url={url} /></View>;
}

export function VideoTitle({ children }) {
  return <Txt v="titleMd" style={{ marginTop: 6 }}>{children}</Txt>;
}
