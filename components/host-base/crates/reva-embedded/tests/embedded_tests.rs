use reva_embedded::embedded::{
    EXCEPTION_RESET_REVA, EXCEPTION_RESET_WORD, RENAME_LINUX, RENAME_WORD, REVA_F, boot_source,
};

#[test]
fn rename_takes_two_strings_at_boot() {
    assert!(REVA_F.contains(RENAME_LINUX), "reva.f's Linux rename moved");
    assert!(!boot_source().contains(RENAME_LINUX));
    assert_eq!(boot_source().matches(RENAME_WORD).count(), 1);
}

#[test]
fn the_interpreter_loop_emits_no_stray_byte() {
    assert!(
        REVA_F.contains(EXCEPTION_RESET_REVA),
        "reva.f's exception-reset moved"
    );
    assert!(!boot_source().contains(EXCEPTION_RESET_REVA));
    assert_eq!(boot_source().matches(EXCEPTION_RESET_WORD).count(), 1);
}
