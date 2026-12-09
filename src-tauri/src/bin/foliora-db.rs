// Sets up the library from a terminal: `foliora-db migrate` or `foliora-db seed`.
fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match foliora_lib::run_cli(&args) {
        Ok(message) => println!("{message}"),
        Err(message) => {
            eprintln!("{message}");
            std::process::exit(1);
        }
    }
}
