export interface MediaInfoMetadata {
    title: string
    artist: string
    imageUrl: string | null
    url: string
}

export interface MediaInfo {
    name: string
    downloadUrl: string
    metadata?: MediaInfoMetadata
}

export type PlaylistInfo = { name: string; tracks: MediaInfo[] }
