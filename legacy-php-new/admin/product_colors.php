<?php
$product_code = $_GET['code'] ?? '';
$product_id = is_string($product_code) ? decode_id($product_code) : null;
if ($product_id === null && isset($_GET['id'])) {
    $product_id = (int) $_GET['id'];
}
$product_id = (int) $product_id;
if ($product_id > 0) {
    header("Location: edit_product.php?code=" . urlencode(encode_id($product_id)));
    exit;
}
require_once 'includes/header.php';
date_default_timezone_set('Africa/Kigali');
$product_query = mysqli_query($conn, "SELECT * FROM products WHERE id = $product_id");
$categories = mysqli_fetch_all(mysqli_query($conn, "SELECT * FROM categories"), MYSQLI_ASSOC);

if (mysqli_num_rows($product_query) == 0) {
    echo "<h2>Product not found.</h2>";
    require_once 'includes/footer.php';
    exit;
}

$product = mysqli_fetch_assoc($product_query);

$images_query = mysqli_query($conn, "SELECT * FROM product_images WHERE product_id = $product_id ORDER BY created_at DESC");

// Fetch existing inventory for this product
$inv_query = mysqli_query($conn, "SELECT color_name, size_name, stock FROM product_inventory WHERE product_id = $product_id");
$inventory_data = [];
if ($inv_query) {
    while($row = mysqli_fetch_assoc($inv_query)) {
        $inventory_data[$row['color_name']][] = [
            'size' => $row['size_name'],
            'stock' => $row['stock']
        ];
    }
}

$has_variants = !empty($inventory_data);
$total_variant_stock = 0;
foreach ($inventory_data as $cName => $sizes) {
    foreach ($sizes as $s) {
        $total_variant_stock += $s['stock'];
    }
}
?>
<!-- Include Tagify -->
<link href="https://cdn.jsdelivr.net/npm/@yaireo/tagify/dist/tagify.css" rel="stylesheet" type="text/css" />
<script src="https://cdn.jsdelivr.net/npm/@yaireo/tagify"></script>
<style>
/* Custom Tagify Styling */
.tagify {
    --tags-border-color: var(--border);
    --tags-hover-border-color: var(--accent);
    --tags-focus-border-color: var(--accent);
    --tag-bg: var(--bg3);
    --tag-hover: var(--bg1);
    --tag-text-color: var(--text);
    --tag-text-color--edit: var(--text);
    --tag-pad: 0.3rem 0.5rem;
    --tag-inset-shadow-size: 1.1em;
    --tag-invalid-color: #ff3e1d;
    --tag-invalid-bg: rgba(255, 62, 29, 0.5);
    background: var(--bg2);
    border-radius: 6px;
    padding: 0;
}
.tagify__input {
    color: var(--text);
}
.tagify__tag > div::before {
    box-shadow: 0 0 0 var(--tag-inset-shadow-size) var(--tag-bg) inset;
}
</style>

<div class="d-flex justify-content-between align-items-center mb-2">
    <div class="small fw-semibold" style="color: var(--text2);"><i class="fas fa-tag me-1 text-accent"></i> <?= htmlspecialchars($product['name']) ?></div>
    <a href="products.php" class="btn btn-sm btn-secondary"><i class="fas fa-arrow-left me-1"></i> Back to Products</a>
</div>

<div class="admin-card p-4 mb-4">
    <h5 class="mb-3">Base Details</h5>
    <form action="actions.php" method="POST" enctype="multipart/form-data">
        <input type="hidden" name="action" value="edit_product">
        <input type="hidden" name="product_id" value="<?= $product_id ?>">
        <div class="row g-3">
            <div class="col-md-4">
                <label class="form-label">Name</label>
                <input type="text" name="name" class="form-control" value="<?= htmlspecialchars($product['name']) ?>" required>
            </div>
            <div class="col-md-2">
                <label class="form-label">Price</label>
                <input type="number" step="0.01" name="price" class="form-control" value="<?= htmlspecialchars($product['price']) ?>" required>
            </div>
            <div class="col-md-3">
                <label class="form-label">Discount Price</label>
                <input type="number" step="0.01" name="discount_price" class="form-control" value="<?= $product['discount_price'] ? htmlspecialchars($product['discount_price']) : '' ?>">
            </div>
            <div class="col-md-3">
                <label class="form-label">Discount Expiry</label>
                <input type="datetime-local" name="discount_expiry" class="form-control" value="<?= isset($product['discount_expiry']) && $product['discount_expiry'] ? date('Y-m-d\TH:i', strtotime($product['discount_expiry'])) : '' ?>" min="<?= date('Y-m-d\TH:i') ?>">
                <small class="text-muted d-block mt-1"><i class="far fa-clock me-1"></i> Kigali time (EAT): <strong class="zora-kigali-clock"><?= date('M d, Y H:i:s') ?></strong></small>
            </div>
            <div class="col-md-3">
                <label class="form-label">Base Stock <?= $has_variants ? '<small class="text-muted" style="font-size:0.7rem">(Auto-calc)</small>' : '' ?></label>
                <input type="number" name="stock" class="form-control" value="<?= $has_variants ? $total_variant_stock : htmlspecialchars($product['stock']) ?>" <?= $has_variants ? 'readonly' : 'required' ?>>
            </div>
            <div class="col-md-6">
                <label class="form-label">Category</label>
                <select name="category_id" class="form-select" required>
                    <option value="">Select Category</option>
                    <?php foreach($categories as $c): ?>
                        <option value="<?= $c['id'] ?>" <?= $product['category_id'] == $c['id'] ? 'selected' : '' ?>><?= htmlspecialchars($c['name']) ?></option>
                    <?php endforeach; ?>
                </select>
            </div>
            <div class="col-md-6">
                <label class="form-label">Update Base Image (Optional)</label>
                <input type="file" name="image" class="form-control" accept="image/*">
            </div>
            <div class="col-12">
                <label class="form-label">Search Tags</label>
                <?php
                $tags_val = '';
                if (!empty($product['tags'])) {
                    $decoded = str_replace('&quot;', '"', $product['tags']);
                    $parsed = json_decode($decoded, true);
                    if (is_array($parsed)) {
                        $tags_val = implode(', ', array_column($parsed, 'value'));
                    } else {
                        $tags_val = $product['tags'];
                    }
                }
                ?>
                <input name="tags" class="form-control" id="edit_tags" value="<?= htmlspecialchars($tags_val) ?>" placeholder="e.g. smartphone, 5G, electronics">
            </div>

            <div class="col-12">
                <label class="form-label">Description</label>
                <textarea name="description" id="product_description" class="form-control" rows="3"><?= htmlspecialchars($product['description']) ?></textarea>
            </div>
            <div class="col-12 text-end">
                <button type="submit" class="btn btn-primary"><i class="fas fa-save"></i> Save Product Details</button>
            </div>
        </div>
    </form>
</div>

<div class="row g-4">
    <!-- Add New Color/Image -->
    <div class="col-md-4">
        <div class="admin-card p-4">
        <div class="admin-card p-4">
            <h5 class="mb-3"><i class="fas fa-plus-circle me-2 text-accent"></i>Add Variation or Gallery Photo</h5>
            <form action="actions.php" method="POST" enctype="multipart/form-data">
                <input type="hidden" name="action" value="add_product_color">
                <input type="hidden" name="product_id" value="<?= $product_id ?>">
                
                <div class="form-check mb-3">
                    <input class="form-check-input" type="checkbox" name="is_gallery" value="1" id="isGalleryCheck" onchange="toggleGalleryMode(this)">
                    <label class="form-check-label" for="isGalleryCheck">
                        Add as Gallery Photo (not a variation)
                    </label>
                </div>

                <div id="variationFields">
                    <div class="mb-3">
                        <label class="form-label">Variation Name / Option</label>
                        <input type="text" name="color_name" id="colorNameInput" class="form-control" placeholder="e.g. Red, 256GB, XL" required>
                    </div>

                    <div class="mb-3">
                        <label class="form-label">Variation Price (RFW) <span class="text-muted">(Optional)</span></label>
                        <input type="number" step="0.01" name="price" class="form-control" placeholder="Leave empty for base price (<?= number_format($product['price']) ?> RFW)">
                    </div>

                    <div class="mb-3">
                        <label class="form-label">Size <span class="text-muted">(Optional, e.g. 42, XL)</span></label>
                        <input type="text" name="sizes" class="form-control" placeholder="e.g. 42, XL, 128GB">
                    </div>

                    <div class="mb-3">
                        <label class="form-label">Variation Stock</label>
                        <input type="number" name="stock" class="form-control" placeholder="Quantity available" min="0" value="0">
                    </div>
                </div>
                
                <div class="mb-3">
                    <label class="form-label">Images (Drag & Drop or Click to browse)</label>
                    <div class="variant-drop-zone position-relative p-3 text-center rounded" id="colorDropZone" style="border: 2px dashed var(--border); background: var(--bg1); cursor: pointer; min-height: 120px; transition: all 0.3s ease;">
                        <div class="variant-drop-prompt" id="colorDropPrompt">
                            <i class="fas fa-images fs-3 text-muted mb-2"></i>
                            <p class="mb-0 text-muted small">Click to browse or drag and drop images here</p>
                        </div>
                        <div class="variant-preview-container d-flex gap-2 flex-wrap mt-2 justify-content-center" id="colorPreviewContainer" style="display: none !important;"></div>
                        <input type="file" name="images[]" id="colorFileInput" class="variant-file-input" accept="image/*" multiple required style="display: none;">
                    </div>
                </div>
                <button type="submit" class="btn btn-success w-100"><i class="fas fa-upload me-2"></i>Save Images</button>
            </form>
            <script>
            function toggleGalleryMode(el) {
                const fields = document.getElementById('variationFields');
                const nameInp = document.getElementById('colorNameInput');
                if (el.checked) {
                    fields.style.display = 'none';
                    nameInp.removeAttribute('required');
                } else {
                    fields.style.display = 'block';
                    nameInp.setAttribute('required', 'required');
                }
            }
            </script>
        </div>
    </div>
    
    <!-- Existing Colors -->
    <div class="col-md-8">
        <div class="admin-card p-4">
            <h5 class="mb-3">Existing Colors</h5>
            <?php 
            $colors_map = [];
            if(mysqli_num_rows($images_query) > 0) {
                while($img = mysqli_fetch_assoc($images_query)) {
                    $colors_map[$img['color_name']]['images'][] = $img;
                }
            }
            
            if(!empty($colors_map)): 
            ?>
            <div class="row g-3">
                <?php foreach($colors_map as $cName => $cData): ?>
                <div class="col-12">
                    <div class="card bg-dark text-white position-relative p-3" style="border: 1px solid var(--border) !important;">
                        <div class="d-flex justify-content-between align-items-center mb-3">
                            <h4 class="mb-0 text-white" style="color: #fb7c00 !important;"><?= htmlspecialchars($cName) ?></h4>
                            <div class="d-flex gap-2">
                                <button type="button" class="btn btn-warning btn-sm" data-bs-toggle="modal" data-bs-target="#updateStockModal_<?= md5($cName) ?>"><i class="fas fa-box"></i> Update Stock</button>
                                <form action="actions.php" method="POST" onsubmit="return customConfirm(event, 'Are you sure you want to delete this entire variation including all sizes and images?')">
                                    <input type="hidden" name="action" value="delete_product_variation">
                                    <input type="hidden" name="product_id" value="<?= $product_id ?>">
                                    <input type="hidden" name="color_name" value="<?= htmlspecialchars($cName) ?>">
                                    <button type="submit" class="btn btn-danger btn-sm"><i class="fas fa-trash"></i> Delete</button>
                                </form>
                            </div>
                        </div>
                        
                        <?php 
                        $inv = $inventory_data[$cName] ?? [];
                        if (!empty($inv)): 
                        ?>
                        <div class="mb-3">
                            <strong class="text-muted-custom text-white">Sizes & Stock:</strong><br>
                            <div class="d-flex flex-wrap gap-2 mt-2">
                                <?php foreach($inv as $s): ?>
                                <div class="border rounded px-2 py-1" style="background: rgba(255,255,255,0.05); border-color: rgba(255,255,255,0.1) !important; font-size: 0.9rem;">
                                    <?= htmlspecialchars($s['size']) ?> 
                                    <span class="badge bg-secondary ms-1"><?= (int)$s['stock'] ?> in stock</span>
                                </div>
                                <?php endforeach; ?>
                            </div>
                        </div>
                        <?php endif; ?>
                        
                        <hr class="my-3" style="border-color: rgba(255,255,255,0.1);">
                        <strong class="text-muted-custom text-white mb-2 d-block">Images:</strong>
                        <div class="d-flex flex-wrap gap-3">
                            <?php foreach($cData['images'] as $img): ?>
                            <div class="position-relative" style="width: 100px; height: 100px; border-radius: 8px; border: 2px solid var(--border);">
                                <img src="../uploads/<?= htmlspecialchars($img['image_path']) ?>" class="w-100 h-100" style="object-fit:cover; border-radius: 6px;">
                                <form action="actions.php" method="POST" onsubmit="return customConfirm(event, 'Delete this image?')" class="position-absolute top-0 end-0">
                                    <input type="hidden" name="action" value="delete_product_image">
                                    <input type="hidden" name="image_id" value="<?= $img['id'] ?>">
                                    <input type="hidden" name="product_id" value="<?= $product_id ?>">
                                    <button type="submit" class="btn btn-danger btn-sm p-0 shadow" style="width: 24px; height: 24px; border-radius: 50%; transform: translate(40%, -40%);"><i class="fas fa-times" style="font-size: 0.7rem;"></i></button>
                                </form>
                            </div>
                            <?php endforeach; ?>
                        </div>
                    </div>
                </div>

                <!-- Update Stock Modal for <?= htmlspecialchars($cName) ?> -->
                <div class="modal fade" id="updateStockModal_<?= md5($cName) ?>" tabindex="-1" aria-hidden="true">
                    <div class="modal-dialog">
                        <div class="modal-content" style="background-color: var(--bg2); color: var(--text);">
                            <form action="actions.php" method="POST">
                                <input type="hidden" name="action" value="update_color_inventory">
                                <input type="hidden" name="product_id" value="<?= $product_id ?>">
                                <input type="hidden" name="color_name" value="<?= htmlspecialchars($cName) ?>">
                                <div class="modal-header border-bottom border-secondary">
                                    <h5 class="modal-title text-white">Update Stock for <?= htmlspecialchars($cName) ?></h5>
                                    <button type="button" class="btn-close btn-close-white" data-bs-dismiss="modal" aria-label="Close"></button>
                                </div>
                                <div class="modal-body">
                                    <div class="size-rows-<?= md5($cName) ?>">
                                        <?php if (!empty($inv)): foreach($inv as $s): ?>
                                        <div class="row g-2 align-items-center mb-2 size-row">
                                            <div class="col-5">
                                                <input type="text" name="size_names[]" class="form-control form-control-sm" value="<?= htmlspecialchars($s['size']) ?>" placeholder="Size (Optional)">
                                            </div>
                                            <div class="col-5">
                                                <input type="number" name="size_stocks[]" class="form-control form-control-sm" value="<?= (int)$s['stock'] ?>" placeholder="Stock" required min="0">
                                            </div>
                                            <div class="col-2 text-end">
                                                <button type="button" class="btn btn-sm btn-outline-danger" onclick="this.closest('.size-row').remove()"><i class="fas fa-trash"></i></button>
                                            </div>
                                        </div>
                                        <?php endforeach; endif; ?>
                                    </div>
                                    <button type="button" class="btn btn-sm btn-outline-primary mt-2" onclick="addSizeRow('size-rows-<?= md5($cName) ?>')"><i class="fas fa-plus"></i> Add Size</button>
                                </div>
                                <div class="modal-footer border-top border-secondary">
                                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Cancel</button>
                                    <button type="submit" class="btn btn-warning">Save Changes</button>
                                </div>
                            </form>
                        </div>
                    </div>
                </div>
                <?php endforeach; ?>
            </div>
            <?php else: ?>
                <p class="text-muted">No additional color images added yet.</p>
            <?php endif; ?>
        </div>
    </div>
</div>

<script>
    // Setup Drag & Drop and Previews for Variant Images
    const dropZoneEl = document.getElementById('colorDropZone');
    const fileInp = document.getElementById('colorFileInput');
    const promptEl = document.getElementById('colorDropPrompt');
    const previewContainerEl = document.getElementById('colorPreviewContainer');

    dropZoneEl.addEventListener('click', (e) => {
        if (e.target.closest('.variant-preview-item')) return;
        fileInp.click();
    });

    dropZoneEl.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZoneEl.style.borderColor = 'var(--accent)';
        dropZoneEl.style.backgroundColor = 'rgba(251, 124, 0, 0.1)';
    });

    dropZoneEl.addEventListener('dragleave', () => {
        dropZoneEl.style.borderColor = 'var(--border)';
        dropZoneEl.style.backgroundColor = 'var(--bg1)';
    });

    dropZoneEl.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZoneEl.style.borderColor = 'var(--border)';
        dropZoneEl.style.backgroundColor = 'var(--bg1)';
        
        if (e.dataTransfer.files.length) {
            const dt = new DataTransfer();
            for(let i=0; i<fileInp.files.length; i++) {
                dt.items.add(fileInp.files[i]);
            }
            for(let i=0; i<e.dataTransfer.files.length; i++) {
                if(e.dataTransfer.files[i].type.startsWith('image/')) {
                    dt.items.add(e.dataTransfer.files[i]);
                }
            }
            fileInp.files = dt.files;
            updateVariantPreviews(fileInp, previewContainerEl, promptEl);
        }
    });

    fileInp.addEventListener('change', () => {
        updateVariantPreviews(fileInp, previewContainerEl, promptEl);
    });

    function updateVariantPreviews(fileInput, container, prompt) {
        container.innerHTML = '';
        if (fileInput.files.length > 0) {
            prompt.style.display = 'none';
            container.style.setProperty('display', 'flex', 'important');
            fileInput.removeAttribute('required');
            
            Array.from(fileInput.files).forEach((file, index) => {
                const reader = new FileReader();
                reader.onload = (e) => {
                    const item = document.createElement('div');
                    item.className = 'variant-preview-item position-relative';
                    item.style.width = '80px';
                    item.style.height = '80px';
                    
                    item.innerHTML = `
                        <img src="${e.target.result}" style="width: 100%; height: 100%; object-fit: cover; border-radius: 8px; border: 1px solid var(--border);">
                        <button type="button" class="btn btn-sm btn-danger position-absolute" style="top: -5px; right: -5px; padding: 2px 6px; border-radius: 50%; font-size: 0.7rem; z-index: 10;" onclick="event.stopPropagation(); removeVariantFile(${index}, fileInput, container, prompt)">
                            <i class="fas fa-times"></i>
                        </button>
                    `;
                    container.appendChild(item);
                };
                reader.readAsDataURL(file);
            });
        } else {
            prompt.style.display = 'block';
            container.style.setProperty('display', 'none', 'important');
            fileInput.setAttribute('required', 'required');
        }
    }

    window.removeVariantFile = function(fileIndex, fileInput, container, prompt) {
        const dt = new DataTransfer();
        Array.from(fileInput.files).forEach((file, index) => {
            if (index !== fileIndex) dt.items.add(file);
        });
        fileInput.files = dt.files;
        updateVariantPreviews(fileInput, container, prompt);
    };

    document.querySelector('.btn-add-size').addEventListener('click', () => {
        const sizeRows = document.getElementById('colorSizeRows');
        const row = document.createElement('div');
        row.className = 'row g-2 align-items-center mb-2 size-row';
        row.innerHTML = `
            <div class="col-5">
                <input type="text" name="size_names[]" class="form-control form-control-sm" placeholder="Size (Optional)">
            </div>
            <div class="col-5">
                <input type="number" name="size_stocks[]" class="form-control form-control-sm" placeholder="Stock" required min="0">
            </div>
            <div class="col-2 text-end">
                <button type="button" class="btn btn-sm btn-outline-danger btn-remove-size"><i class="fas fa-trash"></i></button>
            </div>
        `;
        sizeRows.appendChild(row);
        
        row.querySelector('.btn-remove-size').addEventListener('click', () => {
            row.remove();
            checkDeleteButtons();
        });
        
        checkDeleteButtons();
    });
    
    function checkDeleteButtons() {
        const buttons = document.querySelectorAll('#colorSizeRows .btn-remove-size');
        buttons.forEach(btn => {
            if (buttons.length > 1) {
                btn.removeAttribute('disabled');
            } else {
                btn.setAttribute('disabled', 'disabled');
            }
        });
    }

    window.addSizeRow = function(containerClass) {
        const sizeRows = document.querySelector('.' + containerClass);
        const row = document.createElement('div');
        row.className = 'row g-2 align-items-center mb-2 size-row';
        row.innerHTML = `
            <div class="col-5">
                <input type="text" name="size_names[]" class="form-control form-control-sm" placeholder="Size" required>
            </div>
            <div class="col-5">
                <input type="number" name="size_stocks[]" class="form-control form-control-sm" placeholder="Stock" required min="0">
            </div>
            <div class="col-2 text-end">
                <button type="button" class="btn btn-sm btn-outline-danger" onclick="this.closest('.size-row').remove()"><i class="fas fa-trash"></i></button>
            </div>
        `;
        sizeRows.appendChild(row);
    };

    if(document.getElementById('edit_tags')) {
        new Tagify(document.getElementById('edit_tags'));
    }
</script>

<?php require_once 'includes/footer.php'; ?>
