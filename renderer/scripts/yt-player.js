let tag = document.createElement("script");
tag.src = "https://www.youtube.com/player_api";
let firstScriptTag = document.getElementsByTagName("script")[0];
firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);

let player;
let playerState;
function onYouTubePlayerAPIReady() {
    player = new YT.Player("mainPlayer", {
        playerVars: {
            rel: 0,
            disablekb: 1,
            fs: 0,
        },
        events: {
            "onStateChange": (e) => {
                if (e.data == 1 || e.data == 2) {
                    window.ytPlayer.playingNow ? window.ytPlayer.changeState(e.data, window.ytPlayer.playingNow, true) : null;
                }

                if (e.data == 0) {
                    window.ytPlayer.playNext();
                }
            },
            "onError": (e) => {
                setTimeout(window.ytPlayer.playNext, 1000);
            },
        },
    });
}
