import { useEffect, useMemo, useRef, useState } from "react";
import { spotifyPlaylists, spotifyProfile, spotifyTopArtists } from "../data/spotify.js";

function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

const PlayIcon = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <path d="M6 4l15 8-15 8z" />
  </svg>
);

const PauseIcon = ({ size = 14 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
    <rect x="6" y="4" width="4.5" height="16" rx="1" />
    <rect x="13.5" y="4" width="4.5" height="16" rx="1" />
  </svg>
);

const ShuffleIcon = () => (
  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polyline points="16 3 21 3 21 8" />
    <line x1="4" y1="20" x2="21" y2="3" />
    <polyline points="21 16 21 21 16 21" />
    <line x1="15" y1="15" x2="21" y2="21" />
    <line x1="4" y1="4" x2="9" y2="9" />
  </svg>
);

const VolumeIcon = ({ muted }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" stroke="none" />
    {muted ? (
      <path d="M22 9l-6 6M16 9l6 6" />
    ) : (
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14" />
    )}
  </svg>
);

export default function MusicShowcase({onClose}) {
  const dialog=useRef(null);
  const [page,setPage]=useState("Tracks");
  const list=useRef(null);
  useEffect(()=>{
    const sheet=dialog.current;
    sheet.showModal();
    return ()=>sheet.close();
  },[]);
  useEffect(()=>{list.current.scrollTop=0},[page]);
  const audioRef = useRef(null);
  const [playlistIdx, setPlaylistIdx] = useState(0);
  const [trackIdx, setTrackIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(30);
  const [canSeek, setCanSeek] = useState(false);
  const [muted, setMuted] = useState(false);
  const [audioErr, setAudioErr] = useState("");

  const [likedIds, setLikedIds] = useState(() => new Set([spotifyPlaylists[0]?.id]));

  const currentPlaylist = spotifyPlaylists[playlistIdx] || spotifyPlaylists[0];
  const currentTrack = currentPlaylist.tracks[trackIdx] || null;
  const activePreviewUrl = currentTrack?.previewUrl || null;


  // Collect all playable tracks across all playlists for Shuffle & Discover
  const allPlayable = useMemo(() => {
    const pool = [];
    spotifyPlaylists.forEach((pl, pIdx) => {
      pl.tracks.forEach((tr, tIdx) => {
        if (tr.previewUrl) pool.push({ pIdx, tIdx });
      });
    });
    return pool;
  }, []);

  // Keep mute synced
  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muted;
  }, [muted]);

  // Reset progress cleanly when track URL changes (without interrupting play() gestures)
  useEffect(() => {
    setAudioErr("");
    setCurrentTime(0);
    setDuration(30);
    setCanSeek(false);
    // A second src assignment aborts playback started by a touch gesture.
    if (activePreviewUrl && audioRef.current && audioRef.current.getAttribute("src") !== activePreviewUrl) {
      audioRef.current.src = activePreviewUrl;
    }
    if (!activePreviewUrl && audioRef.current) {
      audioRef.current.pause();
      audioRef.current.removeAttribute("src");
      setIsPlaying(false);
    }
  }, [activePreviewUrl]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !activePreviewUrl) return;
    setAudioErr("");

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      if (!audio.src || audio.src !== activePreviewUrl) audio.src = activePreviewUrl;
      audio.play()
        .then(() => setIsPlaying(true))
        .catch(error => {
          if(error.name==="AbortError") return;
          setIsPlaying(false);
          setAudioErr("Preview blocked. Click Play again or open in Spotify.");
        });
    }
  };

  const playSelection = (pIdx, tIdx = 0, forcePlay = true) => {
    const pl = spotifyPlaylists[pIdx];
    if (!pl) return;
    const sameTrack = pIdx === playlistIdx && tIdx === trackIdx;
    const tr = pl.tracks[tIdx];

    if(!forcePlay)setCurrentTime(0);
    setPlaylistIdx(pIdx);
    setTrackIdx(tIdx);
    setAudioErr("");

    if (!tr?.previewUrl) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.removeAttribute("src");
      }
      setIsPlaying(false);
      return;
    }

    if (sameTrack && forcePlay) {
      togglePlay();
      return;
    }

    const audio = audioRef.current;
    if (forcePlay) {
      if (audio) {
        audio.src = tr.previewUrl;
        audio.muted = muted;
        audio.play()
          .then(() => setIsPlaying(true))
          .catch(error => {
            if(error.name==="AbortError") return;
            setIsPlaying(false);
            setAudioErr("Tap Play to start audio preview.");
          });
      }
    } else if (audio) {
      audio.pause();
      audio.src = tr.previewUrl;
      setIsPlaying(false);
    }
  };

  const shufflePlay = () => {
    if (!allPlayable.length) return;
    const pick = allPlayable[Math.floor(Math.random() * allPlayable.length)];
    playSelection(pick.pIdx, pick.tIdx, true);
  };

  const skipTrack = (dir) => {
    const tracks = currentPlaylist.tracks;
    if (!tracks.length) return;
    for (let step=1; step<tracks.length; step++) {
      const next=(trackIdx + dir*step + tracks.length) % tracks.length;
      if (!tracks[next].previewUrl) continue;
      playSelection(playlistIdx,next,!audioRef.current.paused);
      return;
    }
  };

  const stepDeck = (dir) => {
    const nextIdx = (playlistIdx + dir + spotifyPlaylists.length) % spotifyPlaylists.length;
    choose(nextIdx);
  };

  const handleEnded = () => {
    const tracks = currentPlaylist.tracks;
    const playableIndices = tracks.map((t, i) => (t.previewUrl ? i : -1)).filter((i) => i !== -1);
    if (!playableIndices.length) {
      setIsPlaying(false);
      return;
    }
    const nextIdx = playableIndices[(playableIndices.indexOf(trackIdx) + 1) % playableIndices.length];
    if(nextIdx===trackIdx){setIsPlaying(false);return}
    playSelection(playlistIdx, nextIdx, true);
  };

  const handleKeyDown = (e) => {
    if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
    if (e.code === "Space" && e.target === e.currentTarget) {
      e.preventDefault();
      togglePlay();
    } else if (e.code === "ArrowRight") {
      stepDeck(1);
    } else if (e.code === "ArrowLeft") {
      stepDeck(-1);
    }
  };

  const toggleLike = (id) => {
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  function choose(i){
    playSelection(i,0,false);
    setPage("Tracks");
    list.current.scrollTop=0;
  }
  const playlist=currentPlaylist;
  const track=currentTrack;
  const picture=track?.art||playlist.cover;
  const pad=n=>String(n+1).padStart(2,"0");
  const hideBroken=e=>{e.currentTarget.style.visibility="hidden"};
  return (
    <dialog ref={dialog} className="listening" aria-label="Raj’s listening room"
      onCancel={e=>{e.preventDefault();onClose()}} onKeyDown={handleKeyDown}>
      <audio
        ref={audioRef}
        preload="metadata"
        onPlay={()=>setIsPlaying(true)}
        onPause={()=>setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) setDuration(e.currentTarget.duration);
          setCanSeek(true);
        }}
        onEnded={handleEnded}
        onError={() => {
          setIsPlaying(false);
          if(!audioRef.current?.getAttribute("src")) return;
          setAudioErr("Preview failed. Open the full track on Spotify.");
        }}
      />


      <header className="room-top">
        <button onClick={onClose} aria-label="Back to Beyond Work">← Back</button>
        <strong>Listening room</strong>
        <a href={spotifyProfile.url} target="_blank" rel="noopener noreferrer">Spotify ↗</a>
      </header>
      <div className="room-grid">
        <div className="turntable">
          <div className="sleeve-heading">
            <button onClick={()=>stepDeck(-1)} aria-label="Previous playlist">←</button>
            <div><small>Playlist {pad(playlistIdx)} / {spotifyPlaylists.length}</small>
            <h1>{playlist.name}</h1></div>
            <button onClick={()=>stepDeck(1)} aria-label="Next playlist">→</button>
          </div>
          <div className="platter" key={playlist.id}>
            <div className={"sound-disc"+(isPlaying?" spinning":"")}>
              <div><img src={picture} key={picture} onError={hideBroken} alt=""/></div>
            </div>
            <div className="record-jacket">
              <span>{playlist.name}</span>
              <img key={playlist.cover} src={playlist.cover} onError={hideBroken} alt=""/>
            </div>
          </div>
          <div className="player">
            <a href={track?.url||playlist.url} target="_blank" rel="noopener noreferrer">{track?.title||playlist.name} ↗</a>
            <p>{track?.artist||"Open this collection on Spotify"}</p>
            <div className="scrubber">
              <span>{fmtTime(currentTime)}</span>
              <input type="range" aria-label="Seek preview" min="0" max={duration} step=".1" value={currentTime}
                disabled={!activePreviewUrl||!canSeek}
                onChange={e=>{audioRef.current.currentTime=Number(e.target.value);setCurrentTime(Number(e.target.value))}}/>
              <span>{fmtTime(duration)}</span>
            </div>
            <div className="transport">
              <button aria-label="Shuffle previews" onClick={shufflePlay}><ShuffleIcon/></button>
              <button disabled={!track} onClick={()=>skipTrack(-1)} aria-label="Previous track">|◀</button>
              <button className="start-preview" disabled={!activePreviewUrl} onClick={togglePlay} aria-label={isPlaying?"Pause":"Play preview"}>
                {isPlaying?<PauseIcon size={22}/>:<PlayIcon size={22}/>}
              </button>
              <button disabled={!track} onClick={()=>skipTrack(1)} aria-label="Next track">▶|</button>
              <button aria-label={muted?"Unmute":"Mute"} onClick={()=>setMuted(v=>!v)}><VolumeIcon muted={muted}/></button>
            </div>
            <div role="status" className="track-status">{audioErr||(!activePreviewUrl?"No preview available":"30-second preview")}</div>
          </div>
        </div>
        <div className="library">
          <div className="library-tabs">
            {["Tracks","Playlists","Artists"].map(tab=><button key={tab} aria-pressed={page===tab} onClick={()=>setPage(tab)}>{tab}</button>)}
          </div>
          <div ref={list} className="library-scroll">
            {page==="Tracks" && <>
              <div className="library-intro">
                <a href={playlist.url} target="_blank" rel="noopener noreferrer">Open playlist ↗</a>
                <button onClick={()=>toggleLike(playlist.id)} aria-label="Save playlist" aria-pressed={likedIds.has(playlist.id)}>{likedIds.has(playlist.id)?"♥":"♡"}</button>
              </div>
              {playlist.tracks.map((song,i)=>
                <div key={i} className="music-item" data-active={i===trackIdx}>
                  <button onClick={()=>playSelection(playlistIdx,i,!!song.previewUrl)}>
                    <small>{i===trackIdx&&isPlaying?"Ⅱ":pad(i)}</small>
                    <img loading="lazy" src={song.art} onError={hideBroken} alt=""/>
                    <span>{song.title}<small>{song.artist}</small></span>
                  </button>
                  <a href={song.url||playlist.url} target="_blank" rel="noopener noreferrer" aria-label={"Open "+song.title+" in Spotify"}>{song.duration} ↗</a>
                </div>)}
              {!playlist.tracks.length&&<p>{playlist.description||"This playlist is available on Spotify."}</p>}
            </>}
            {page==="Playlists" && spotifyPlaylists.map((pl,i)=>
              <div key={pl.id} className="music-item" data-active={i===playlistIdx}>
                <button onClick={()=>choose(i)}>
                  <small>{pad(i)}</small><img loading="lazy" decoding="async" src={pl.cover} onError={hideBroken} alt=""/>
                  <span>{pl.name}<small>{pl.trackCount?pl.trackCount+" tracks":"Spotify recap"}</small></span>
                </button>
                <button className="heart" aria-label={"Save "+pl.name} aria-pressed={likedIds.has(pl.id)} onClick={()=>toggleLike(pl.id)}>{likedIds.has(pl.id)?"♥":"♡"}</button>
              </div>)}
            {page==="Artists" && spotifyTopArtists.map(artist=>
              <div className="music-item" key={artist.url}>
                <a href={artist.url} target="_blank" rel="noopener noreferrer">
                  <small>{artist.rank}</small><img loading="lazy" decoding="async" src={artist.image} alt="" onError={hideBroken}/>
                  <span>{artist.name}</span> ↗
                </a>
              </div>)}
          </div>
        </div>
      </div>
    </dialog>
  );
}
