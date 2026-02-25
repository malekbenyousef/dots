
vim.opt.number = true
vim.opt.relativenumber = true
vim.opt.splitbelow = true
vim.opt.splitright = true
vim.opt.wrap = false
vim.opt.clipboard = "unnamedplus"
vim.opt.scrolloff = 999
vim.opt.expandtab = true
vim.opt.tabstop = 4
vim.opt.shiftwidth = 4
vim.opt.scrolloff = 999
vim.opt.virtualedit = "block"
vim.opt.inccommand = "split"
vim.opt.ignorecase = true
vim.opt.termguicolors = true
vim.g.mapleader = " "

-- Next buffer
vim.keymap.set("n", "<C-J>", ":bn<CR>", { noremap = true, silent = true })
-- Previous buffer
vim.keymap.set("n", "<C-K>", ":bp<CR>", { noremap = true, silent = true })
--diagnostics


vim.diagnostic.config({
    virtual_lines = true;
})

