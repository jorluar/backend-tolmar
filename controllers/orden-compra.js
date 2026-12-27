'use strict'
const mysqlConnection = require('../database/db.js');

const controller = {
    //--Registrar un nuevo compra--//
    save: (req, res) => {
		//-- Recoger los parámetros de la petición
		const params = req.body;
		const dataProducts = params.detOrden;

        //-- Crear objeto de compra
        const {fcoc_subtotal, fcoc_isv, fcoc_total, fcoc_estado, fcpv_id, fcus_id, fccc_id} = params;

        const query = `
            INSERT INTO fc_orden_compras (fcoc_fecha, fcoc_subtotal, fcoc_isv, fcoc_total, fcoc_estado, fcoc_fecha_mod, fcpv_id, fcus_id, fccc_id) VALUES (DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);
        `;
        mysqlConnection.query(query, [fcoc_subtotal, fcoc_isv, fcoc_total, fcoc_estado, fcpv_id, fcus_id, fccc_id], (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al registrar orden de compra!",
                    error: err
                });  
            }
            let insOcpra = rows.insertId;
            //--Actualizar estado de cotización de compra--//
            mysqlConnection.query("UPDATE fc_cotiza_compras SET fccc_estado='Autorizada', fccc_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fccc_id=?;", [fccc_id], (err, rowsup)=>{
                if(err){
                    return res.status(500).send({
                        status: "Error",
                        message: "Error al actualizar compra!",
                        error: err
                    })  
                }         
                //--Registrar detalle de productos--//
                dataProducts.forEach((detPro) => {
                    mysqlConnection.query("INSERT INTO fc_det_orden_compras (fcdoc_cantidad, fcdoc_precio, fcdoc_rebaja, fcdoc_preciov, fcdoc_importe, fcdoc_isv, fcdoc_fecha_mod, fcpr_id, fcoc_id, fcal_id) VALUES (?, ?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);", [detPro.cantidad, detPro.precio, detPro.rebaja, detPro.preciov, detPro.importe, detPro.pisv, detPro.id, insOcpra, detPro.idalm], (err, rowsd)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al registrar detalle de orden de compra!",
                                error: err
                            }); 
                        }     
                    });
                });
                return res.status(200).send({
                    status: "Success",
                    message: "Se registró la orden de compra correctamente!"
                });  
            });
        });
	},
    //--Actualización de una compra en específico--//
    update: (req, res) => {
		//--Recoger datos del compra
		const params = req.body;
        const dataProducts = params.detOrden;

        //--Comprobar si compra existe en base de datos--//
        mysqlConnection.query("SELECT * FROM fc_orden_compras WHERE fcoc_id = "+params.fcoc_id+";", (err, ctshop)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al buscar orden de compra específica!"
                });  
            }
            if (ctshop.length > 0) {
                //-- Si existe -- //
                //-- Crear objeto de compra
                const {fcoc_subtotal, fcoc_isv, fcoc_total, fcoc_estado, fcus_id, fcoc_id} = params;
                const query = `
                    UPDATE fc_orden_compras SET fcoc_estado=?, fcoc_subtotal=?, fcoc_isv=?, fcoc_total=?, fcoc_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR), fcoc_usuario_mod=? WHERE fcoc_id=?;
                `;
                //--Actualizar información del compra--//
                mysqlConnection.query(query, [fcoc_estado, fcoc_subtotal, fcoc_isv, fcoc_total, fcus_id, fcoc_id], (err, rowsup)=>{
                    if(err){
                        return res.status(500).send({
                            status: "Error",
                            message: "Error al actualizar orden de compra!",
                            error: err
                        })  
                    }
                    //--Eliminar detalle de orden---
                    mysqlConnection.query("Delete From fc_det_orden_compras Where fcoc_id="+ fcoc_id, (err, drows)=>{
                        if(err){
                            return res.status(500).send({
                                status: "Error",
                                message: "Error al eliminar detalle de orden de compra!",
                                error: err
                            })  
                        }
                        //--Registrar detalle de productos--//
                        dataProducts.forEach((detPro) => {
                            mysqlConnection.query("INSERT INTO fc_det_orden_compras (fcdoc_cantidad, fcdoc_precio, fcdoc_preciov, fcdoc_importe, fcdoc_isv, fcdoc_fecha_mod, fcpr_id, fcoc_id, fcal_id) VALUES (?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL 6 HOUR), ?, ?, ?);", [detPro.cantidad, detPro.precio, detPro.preciov, detPro.importe, detPro.pisv, detPro.id, fcoc_id, detPro.idalm], (err, rowsd)=>{
                                if(err){
                                    return res.status(500).send({
                                        status: "Error",
                                        message: "Error al registrar detalle de orden de compra!",
                                        error: err
                                    }); 
                                }     
                            });
                        });
                        return res.status(200).send({
                            status: "Success",
                            message: "Se actualizó la compra correctamente!"
                        }); 
                    });       
                }); 
            }else{
                return res.status(500).send({
                    status: "Empty",
                    message: "La compra "+params.fcoc_id+" no está registrada!"
                });  
            }
        });
    },
    //--Información de una orden de compra específica--//
    show: (req, res) => { 
        let idocpra = req.params.id;
        
		mysqlConnection.query("SELECT * FROM fc_orden_compras p Inner Join fc_det_orden_compras d On p.fcoc_id=d.fcoc_id Inner Join fc_usuarios u On p.fcus_id = u.fcus_id Where p.fcoc_id="+idocpra, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar orden de compra!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    ocpra: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        })
    },
    //--Información de una orden de compra específica--//
    closeoc: (req, res) => { 
        let idocpra = req.params.id;
        
		mysqlConnection.query("Update fc_orden_compras Set fcoc_estado='Cerrada', fcoc_fecha_mod=DATE_SUB(NOW(), INTERVAL 6 HOUR) Where fcoc_id="+idocpra, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al cerrar orden de compra!"
                })  
            }
            return res.status(200).send({
                status: "Success",
                message: "Orden de compra cerrada correctamente!"
            }); 
        })
    },
    //--Información del detalle de una orden de compra específica--//
    showd: (req, res) => { 
        let idocpra = req.params.id;
        
		mysqlConnection.query("SELECT d.fcpr_id id, p.fcpr_codigo codigo, p.fcpr_nombre nombre, d.fcdoc_cantidad cantidad, d.fcdoc_precio precio, concat('L. ', format(d.fcdoc_precio,2)) preciotb, d.fcdoc_preciov preciov, d.fcdoc_importe importe, concat('L. ', format(d.fcdoc_precio,2)) importetb, d.fcoc_id, d.fcal_id idalm, a.fcal_nombre almacen, d.fcdoc_isv pisv, case when d.fcdoc_isv='si' then 'ISV' else 'Exento' end isv FROM fc_det_orden_compras d Inner Join fc_productos p On p.fcpr_id=d.fcpr_id Inner Join fc_almacenes a On d.fcal_id=a.fcal_id Where d.fcoc_id="+idocpra+" Order by p.fcpr_nombre;", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar orden de compra!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    ocpra: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        });
    },
    //--Detalle de una orden de compra para reporte en excel
    showdo: (req, res)=>{
        let idoc = req.params.id;
        let query = `Select o.fcoc_id ID, DATE_FORMAT(o.fcoc_fecha,'%d/%m/%Y') FECHA, o.fcoc_subtotal SUBTOTAL, o.fcoc_isv ISV, o.fcoc_total TOTAL, o.fcoc_estado ESTADO, p.fcpv_nombre PROVEEDOR, 
            r.fcpr_codigo CODIGO, r.fcpr_nombre PRODUCTO, d.fcdoc_cantidad CANTIDAD, d.fcdoc_precio PRECIO_COSTO, d.fcdoc_preciov PRECIO_VENTA, d.fcdoc_importe IMPORTE, 
            a.fcal_nombre ALMACEN From fc_orden_compras o Inner Join fc_det_orden_compras d On o.fcoc_id=d.fcoc_id Inner Join fc_proveedores p On o.fcpv_id=p.fcpv_id 
            Inner Join fc_productos r On d.fcpr_id=r.fcpr_id Inner Join fc_almacenes a On a.fcal_id=d.fcal_id Where o.fcoc_id = `+idoc+` Order By r.fcpr_nombre;`;
        mysqlConnection.query(query, (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar detalle de orden de compra!"
                })  
            }
            
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    ocpra: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        });
    },
    //--Información de una compra por tipo--//
    showtp: (req, res) => { 
        let tipo = req.params.tp;
        
		mysqlConnection.query("SELECT * FROM fc_orden_compras p INNER JOIN fc_usuarios u On p.fcus_id = u.fcus_id Where p.fcoc_tipo="+tipo+" Order by p.fcoc_fecha desc;", (err, rows)=>{
            if(err){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar compra!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    ocpra: rows
                });  
            }else{
                return res.status(200).send({
                    status: "Empty"
                });  
            }     
        })
    },
    //--Información de todas las ordenes por rango de fecha--//
    showfh: (req, res) => {
        let fhi = req.params.fi;
        let fhf = req.params.ff;

		mysqlConnection.query("SELECT * FROM fc_orden_compras Where fcoc_fecha Between '"+fhi+"' And '"+fhf+"' ORDER BY fcoc_fecha limit 20000;", (error, rows)=>{
            if(error){
                console.log(error)
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar ordenes!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    ocpra: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success"
                }); 
            }     
        });
    },
    //--Información de todas las ordenes registradas--//
    showg: (req, res) => {
        let idsuc = req.params.ids;
		mysqlConnection.query("SELECT c.*, date_format(c.fcoc_fecha, '%d/%m/%Y') cfecha, p.fcpv_id id, p.fcpv_nombre proveedor, concat('L. ', format(c.fcoc_subtotal,2)) subtb, concat('L. ', format(c.fcoc_isv,2)) isvtb, concat('L. ', format(c.fcoc_total,2)) tottb FROM fc_orden_compras c Inner Join fc_proveedores p On c.fcpv_id=p.fcpv_id Inner Join fc_usuarios u ON c.fcus_id=u.fcus_id WHERE c.fcoc_estado='Registrada' and u.fcsu_id="+idsuc+" ORDER BY c.fcoc_fecha desc limit 20000;", (error, rows)=>{
            if(error){
                return res.status(500).send({
                    status: "Error",
                    message: "Error al listar ordenes!"
                })  
            }
            if(rows.length > 0){
                return res.status(200).send({
                    status: "Success",
                    type: "Ok",
                    ocpra: rows
                });   
            }else{
                return res.status(200).send({
                    status: "Success",
                    type: "Empty"
                }); 
            }       
        });
    }
}

module.exports = controller;