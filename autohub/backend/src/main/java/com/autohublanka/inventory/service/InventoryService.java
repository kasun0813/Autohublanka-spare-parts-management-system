package com.autohublanka.inventory.service;

import com.autohublanka.common.exception.ConflictException;
import com.autohublanka.common.exception.NotFoundException;
import com.autohublanka.common.util.Text;
import com.autohublanka.inventory.dto.InventoryRequest;
import com.autohublanka.inventory.dto.InventoryResponse;
import com.autohublanka.inventory.entity.Inventory;
import com.autohublanka.inventory.repository.InventoryRepository;
import com.autohublanka.inventory.repository.StockMovementRepository;
import com.autohublanka.procurement.repository.GoodsReceiptRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@Transactional
public class InventoryService {

    private final InventoryRepository inventoryRepository;
    private final StockMovementRepository movementRepository;
    private final GoodsReceiptRepository goodsReceiptRepository;

    public InventoryService(InventoryRepository inventoryRepository,
                            StockMovementRepository movementRepository,
                            GoodsReceiptRepository goodsReceiptRepository) {
        this.inventoryRepository = inventoryRepository;
        this.movementRepository = movementRepository;
        this.goodsReceiptRepository = goodsReceiptRepository;
    }

    @Transactional(readOnly = true)
    public List<InventoryResponse> findAll(boolean lowStockOnly) {
        var records = lowStockOnly ? inventoryRepository.findLowStock() : inventoryRepository.findAllWithPart();
        return records.stream().map(InventoryResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public InventoryResponse findById(Long id) {
        return InventoryResponse.from(getInventory(id));
    }

    /** Only reorder level and location can be edited; the quantity changes only through goods receipts, orders and claims. */
    public InventoryResponse update(Long id, InventoryRequest request) {
        Inventory inventory = getInventory(id);

        inventory.setReorderLevel(request.reorderLevel());
        inventory.setLocation(Text.clean(request.location()));
        return InventoryResponse.from(inventoryRepository.save(inventory));
    }

    /** Physically deletes the stock record together with its movement history. */
    public void delete(Long id) {
        Inventory inventory = getInventory(id);

        if (goodsReceiptRepository.existsByStockMovementInventoryId(id)) {
            throw new ConflictException("This stock record has goods receipts (GRNs) linked to it. "
                    + "Delete those goods receipts first.");
        }

        movementRepository.deleteAll(movementRepository.findByInventoryId(id));
        inventoryRepository.delete(inventory);
    }

    private Inventory getInventory(Long id) {
        return inventoryRepository.findById(id)
                .orElseThrow(() -> NotFoundException.of("Stock record", id));
    }
}
