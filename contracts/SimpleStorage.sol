// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

/**
 * SimpleStorage - Oddiy saqlash kontrakti
 * Bu kontrakt qiymatni saqlash va o'qish imkonini beradi
 */
contract SimpleStorage {
    uint256 private storedValue;
    string private ownerName;
    
    // Hodisa (Event) - tranzaksiya muvaffaqiyatli bo'lganda chiqadi
    event ValueChanged(uint256 oldValue, uint256 newValue, address changedBy);
    event OwnerNameChanged(string oldName, string newName, address changedBy);

    constructor() {
        storedValue = 0;
        ownerName = "Default";
    }

    // VIEW funksiya - gas sarflamaydi, faqat o'qiydi
    function getValue() public view returns (uint256) {
        return storedValue;
    }

    // VIEW funksiya - egasi nomini qaytaradi
    function getOwnerName() public view returns (string memory) {
        return ownerName;
    }

    // SEND funksiya - qiymatni o'zgartiradi (gas sarflaydi)
    function setValue(uint256 _newValue) public {
        uint256 oldValue = storedValue;
        storedValue = _newValue;
        emit ValueChanged(oldValue, _newValue, msg.sender);
    }

    // SEND funksiya - egasi nomini o'zgartiradi
    function setOwnerName(string memory _name) public {
        string memory oldName = ownerName;
        ownerName = _name;
        emit OwnerNameChanged(oldName, _name, msg.sender);
    }

    // VIEW funksiya - kontrakt ma'lumotlarini qaytaradi
    function getContractInfo() public view returns (uint256, string memory) {
        return (storedValue, ownerName);
    }
}
