<template>
    <NuxtLayout name="service-page">
        <template #form>
            <form class="service-form" @submit.prevent="download">
                <Heading margin-bottom="41px">
                    Download track from SoundCloud
                </Heading>

                <IconTextField
                    v-model.trim="trackLink"
                    type="url"
                    placeholder="Track link"
                    full-width
                >
                    <img
                        src="~~/assets/images/link.svg"
                        alt="Two paperclips, link icon"
                    />
                </IconTextField>

                <ToggleButton v-model="options.includeArtistInFilename">
                    Include artist username in filename
                </ToggleButton>

                <ToggleButton v-model="options.includeMetadata">
                    Include metadata (cover, title, artist)
                </ToggleButton>

                <div class="actions">
                    <LoadingButton :loading="loading"> Download </LoadingButton>

                    <button
                        class="action-text"
                        type="button"
                        @click="emit('tab-switched', 2)"
                    >
                        Download playlist
                    </button>
                </div>

                <ErrorText :visible="errorTextVisible">
                    {{ errorText }}
                </ErrorText>
            </form>
        </template>

        <template #icon>
            <img
                src="~~/assets/images/soundcloud.svg"
                alt="Cloud with sound waves, SoundCloud logo"
                class="page-icon"
            />
        </template>

        <OtherToolsSection
            platform-name="SoundCloud"
            :tools-pages="[
                {
                    title: 'Export & Import playlist',
                    link: '/soundcloud/save-playlist',
                    iconSrc: '/images/soundcloud-save-playlist-black.svg',
                    darkThemeIconSrc:
                        '/images/soundcloud-save-playlist-white.svg',
                    iconAltText:
                        'Cloud with sound waves (SoundCloud logo) and the up arrow on top',
                },
            ]"
        />
    </NuxtLayout>
</template>

<script lang="ts" setup>
import JsFileDownloader from 'js-file-downloader'
import { ID3Writer } from 'browser-id3-writer'
import type { MediaInfo, MediaInfoMetadata } from '~/types/media-info'
import { DEFAULT_DOWNLOAD_ERROR_MESSAGE } from '~/constants/messages'
import {
    ID3_TITLE,
    ID3_ARTIST,
    ID3_PUBLISHER_URL,
    ID3_COVERFRONT_IMAGE,
    ID3_IMAGE,
} from '~/constants/id3-tags'

const emit = defineEmits<{
    (event: 'tab-switched', tabNumber: number): void
}>()

const { errorTextVisible, errorText, showErrorText } = useErrorText()

const trackLink = ref('')
const options = reactive({
    includeArtistInFilename: true,
    includeMetadata: true,
})
const loading = ref(false)

const { waitForFfmpeg } = useFfmpegWasm()

async function download() {
    const trackLinkValue = trackLink.value
    if (trackLinkValue.length < 1) {
        showErrorText('You should enter track link to download it')
    } else {
        try {
            loading.value = true

            const response = await fetch(
                `/api/media-info/soundcloud/track?url=${trackLinkValue}` +
                    `&exclude_artist=${!options.includeArtistInFilename}`,
            )

            if (!response.ok) {
                if (response.status == 404) {
                    showErrorText('Track with entered link not found')
                } else if (response.status == 400) {
                    showErrorText('Provided link is not a track')
                } else {
                    showErrorText(DEFAULT_DOWNLOAD_ERROR_MESSAGE)
                }

                loading.value = false
                return
            }

            const trackInfo: MediaInfo = await response.json()

            const trackM3u8Data = await (
                await fetch(trackInfo.downloadUrl)
            ).text()
            const mp3Buffer = await convertM3u8ToMp3(
                await waitForFfmpeg(),
                trackM3u8Data,
            )

            if (options.includeMetadata && trackInfo.metadata) {
                await new JsFileDownloader({
                    url: await includeMetadata(
                        trackInfo.name,
                        trackInfo.metadata,
                        mp3Buffer,
                    ),
                    filename: trackInfo.name + '.mp3',
                })

                loading.value = false
                return
            }

            await new JsFileDownloader({
                url: URL.createObjectURL(
                    new Blob([mp3Buffer], { type: 'audio/mpeg' }),
                ),
                filename: trackInfo.name + '.mp3',
            })

            loading.value = false
        } catch (error) {
            console.error(error)

            showErrorText(DEFAULT_DOWNLOAD_ERROR_MESSAGE)
            loading.value = false
        }
    }
}

async function includeMetadata(
    trackName: string,
    metadata: MediaInfoMetadata,
    audioBuffer: ArrayBuffer,
): Promise<string> {
    const trackImageData = metadata.imageUrl
        ? await (await fetch(metadata.imageUrl)).arrayBuffer()
        : null

    const writer = new ID3Writer(audioBuffer)

    writer.setFrame(ID3_TITLE, metadata.title)
    writer.setFrame(ID3_ARTIST, [metadata.artist])
    writer.setFrame(ID3_PUBLISHER_URL, metadata.url)

    if (trackImageData) {
        writer.setFrame(ID3_IMAGE, {
            type: ID3_COVERFRONT_IMAGE,
            data: trackImageData,
            description: trackName,
        })
    }

    writer.addTag()

    return writer.getURL()
}
</script>

<style lang="scss" scoped></style>
