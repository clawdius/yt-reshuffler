import * as HTMLs from "./HTMLs.js";
import { changeLayout, jumpTo, resetSearch, getCurrentMusicPosition, channelCleaner } from "./utils.js";

import { stateVars, stateElements } from "./states.js";
import { assignSongsContainer } from "./main-handlers.js";

export function randomizer() {
    const rIndex = Math.floor(Math.random() * stateVars.songs.length);
    return playerController.changePlayer(stateVars.songs[rIndex]);
}

//---------

export let playerController = {
    changeState(state, playingNow, embed) {
        const musicContainerCurrent = document.querySelector(`.music-container[data-id="${playingNow}"]`);
        const musicContainerImage = document.querySelector(`.music-container[data-id="${playingNow}"] img`);
        const stateControlImage = document.querySelector(`#controlState img`);

        const defWinTitle = `YT-Reshuffler - ${stateVars.playlistSettings.playlistName}`;
        const currPlayWinTitle = `Now Playing - ${musicContainerCurrent.dataset.title}`;

        if (stateVars.playingNow != null) {
            switch (state) {
                case 1: {
                    // Pausing a played video
                    embed ? null : player.pauseVideo();

                    musicContainerImage.src = embed ? "/renderer/assets/pause-icon.svg" : "/renderer/assets/play-icon.svg";
                    stateControlImage.src = "/renderer/assets/pause-icon.svg";

                    embed ? window.playlistAPI.changeWindowTitle(currPlayWinTitle) : window.playlistAPI.changeWindowTitle(defWinTitle);

                    break;
                }
                case 3:
                case 2: {
                    // Playing a paused / stopped video
                    embed ? null : player.playVideo();

                    musicContainerImage.src = embed ? "/renderer/assets/play-icon.svg" : "/renderer/assets/pause-icon.svg";
                    stateControlImage.src = "/renderer/assets/play-icon.svg";

                    embed ? window.playlistAPI.changeWindowTitle(defWinTitle) : window.playlistAPI.changeWindowTitle(currPlayWinTitle);

                    break;
                }
            }
        }
    },
    changePlayer(musicContainer) {
        // Adjust width for active player state
        changeLayout("active");

        if (stateVars.playingNow != null) {
            stateVars.playingBefore = stateVars.playingNow;
        }

        // Get playingNow
        stateVars.playingNow = musicContainer.dataset.id;

        if (stateVars.playingNow == stateVars.playingBefore) {
            playerController.changeState(player.getPlayerState(), stateVars.playingNow, false);
        }

        // Change music
        if (stateVars.playingBefore != stateVars.playingNow) {
            // Add stateIcon to the current playing song on right side
            const musicContainerCurrent = document.querySelector(`.music-container[data-id="${stateVars.playingNow}"]`);
            musicContainerCurrent.classList.add("playing");
            musicContainerCurrent.insertAdjacentHTML("beforeend", HTMLs.stateIcon("mini", "pause"));

            stateElements.info.innerHTML = `<span style="font-size: 8pt">${musicContainerCurrent.dataset.pos}.</span> ${musicContainerCurrent.dataset.title}`;

            // Remove the stateIcon on previous song
            if (stateVars.playingBefore != null) {
                const musicContainerBefore = document.querySelector(`.music-container[data-id="${stateVars.playingBefore}"]`);
                musicContainerBefore.classList.remove("playing");
                musicContainerBefore.removeChild(musicContainerBefore.lastElementChild);
            }

            window.playlistAPI.changeWindowTitle(`Now Playing - ${musicContainer.dataset.title}`);

            // Update presence if user activate from settings, added workaround for deleted video
            if (stateVars.appSettings.useDiscord && musicContainer.dataset.title != "Deleted video") {
                setTimeout(() => {
                    window.richPresence.setActivity({
                        title: musicContainer.dataset.title,
                        details: musicContainer.dataset.channel,
                        id: musicContainer.dataset.id,
                        playlistName: stateVars.playlistSettings.playlistName,
                        thumb: musicContainer.dataset.thumb,
                    });
                }, 1000);
            }

            player.loadVideoById(musicContainer.dataset.id);
            return player.playVideo();
        }
    },
    changeDirection: {
        next() {
            if (stateVars.playingNow != null) {
                // -- Empty search value, just play next.
                if (stateElements.searchInput.value === "") {
                    let curr = getCurrentMusicPosition();
                    curr == stateVars.songs.length - 1 ? (curr = -1) : curr;
                    return playerController.changePlayer(stateVars.songs[curr + 1]);
                }

                // -- Non-empty search value
                // List all the non-hidden music container
                const visibleCont = document.querySelectorAll(".music-container:not(.hidden)");

                // Prevent empty visible container to be selected
                if (visibleCont.length > 0) {
                    // Case of only 1 search appear, go back to 0 second
                    if (visibleCont.length == 1) {
                        return player.seekTo(0);
                    } else {
                        // Find the current music position based on visible container
                        let curr = getCurrentMusicPosition("visible", visibleCont);
                        curr == visibleCont.length - 1 ? (curr = -1) : curr;
                        return playerController.changePlayer(visibleCont[curr + 1]);
                    }
                }
            }
        },
        previous() {
            if (stateVars.playingNow != null) {
                // -- Reset music
                // Resets to 0 second if the music current time is more than 3 seconds
                if (Math.floor(player.getCurrentTime() >= 3)) {
                    return player.seekTo(0);
                }

                // -- Empty search value
                if (stateElements.searchInput.value === "") {
                    let curr = getCurrentMusicPosition();
                    curr == 0 ? (curr = stateVars.songs.length) : curr;
                    return playerController.changePlayer(stateVars.songs[curr - 1]);
                }

                // -- Non-empty search value
                // List all the non-hidden music container
                const visibleCont = document.querySelectorAll(".music-container:not(.hidden)");

                if (visibleCont.length > 0) {
                    // Case of only 1 search appear, go back to 0 second
                    if (visibleCont.length == 1) {
                        return player.seekTo(0);
                    } else {
                        // Find the current music position based on visible container
                        let curr = getCurrentMusicPosition("visible", visibleCont);
                        curr == 0 ? (curr = visibleCont.length) : curr;
                        return playerController.changePlayer(visibleCont[curr - 1]);
                    }
                }
            }
        },
    },
};

export let playlistController = {
    async load(name) {
        let res = await window.playlistAPI.loadPlaylist(name);

        if (stateElements.playlistContainer.innerHTML != "") {
            stateElements.playlistContainer.innerHTML = "";
        }

        let musicContainer;
        let pos = 1;

        for (let s of res.songs) {
            // Not-so-hacky workaround because I don't want to use `createElement`
            musicContainer = HTMLs.musicContainer(s.title, channelCleaner(s.channel), s.id, pos, s.thumbnail);
            stateElements.playlistContainer.insertAdjacentHTML("beforeend", musicContainer);
            pos++;
        }

        // Default presence value for loading playlist
        if (stateVars.appSettings.useDiscord) {
            window.richPresence.setActivity({
                title: name,
                details: "Browsing musics",
            });
        }

        // Assign containers function every playlist load
        return assignSongsContainer();
    },
    async reset(name) {
        await playlistController.load(name);

        stateVars.playingBefore = null;
        stateVars.playingNow = null;

        // Resets column width
        changeLayout("reset");

        // Resets search
        resetSearch();

        // Resets info
        stateElements.info.innerHTML = "";

        // Scroll to first music
        jumpTo(1, "smooth");

        return player.pauseVideo();
    },
};
