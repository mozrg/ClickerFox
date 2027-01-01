use flate2::write::GzEncoder;
use flate2::Compression;
use std::env;
use std::fs::{self, File};
use std::io::Write;
use std::path::PathBuf;

fn main() {
    let manifest_dir = PathBuf::from(env::var("CARGO_MANIFEST_DIR").unwrap());
    let payload_src = manifest_dir
        .join("..")
        .join("src-tauri")
        .join("target")
        .join("release")
        .join("clickerfox.exe");

    println!("cargo:rerun-if-changed={}", payload_src.display());

    let out_dir = PathBuf::from(env::var("OUT_DIR").unwrap());
    let gz_path = out_dir.join("clickerfox.exe.gz");
    let meta_path = out_dir.join("payload_meta.rs");

    let raw_bytes = fs::read(&payload_src).unwrap_or_else(|err| {
        panic!(
            "Не найден собранный бинарник ClickerFox по пути {}: {}. Сначала выполните `cargo tauri build --no-bundle`.",
            payload_src.display(),
            err
        )
    });

    let uncompressed_len = raw_bytes.len() as u64;

    let gz_file = File::create(&gz_path).expect("failed to create clickerfox.exe.gz");
    let mut encoder = GzEncoder::new(gz_file, Compression::best());
    encoder
        .write_all(&raw_bytes)
        .expect("failed to compress clickerfox.exe");
    encoder.finish().expect("failed to finalize gzip stream");

    let meta_src = format!(
        "pub const PAYLOAD_GZ: &[u8] = include_bytes!(concat!(env!(\"OUT_DIR\"), \"/clickerfox.exe.gz\"));\npub const PAYLOAD_UNCOMPRESSED_BYTES: u64 = {};\n",
        uncompressed_len
    );
    fs::write(&meta_path, meta_src).expect("failed to write payload_meta.rs");

    tauri_build::build();
}
