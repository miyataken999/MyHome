<?php
			$optionsArray = array(
	'totals' => array(
		'app_id' => array(
			'totalsType' => '' 
		),
		'app_name' => array(
			'totalsType' => '' 
		),
		'tab_label' => array(
			'totalsType' => '' 
		),
		'owner_name' => array(
			'totalsType' => '' 
		),
		'data_table_name' => array(
			'totalsType' => '' 
		),
		'status' => array(
			'totalsType' => '' 
		),
		'gss_url' => array(
			'totalsType' => '' 
		),
		'plugin_html_name' => array(
			'totalsType' => '' 
		),
		'linked_jobs_count' => array(
			'totalsType' => '' 
		),
		'avg_win_score' => array(
			'totalsType' => '' 
		),
		'chat_count' => array(
			'totalsType' => '' 
		),
		'updated_at' => array(
			'totalsType' => '' 
		) 
	),
	'fields' => array(
		'gridFields' => array( 
			'app_id',
			'app_name',
			'tab_label',
			'owner_name',
			'data_table_name',
			'status',
			'gss_url',
			'plugin_html_name',
			'linked_jobs_count',
			'avg_win_score',
			'chat_count',
			'updated_at' 
		),
		'exportFields' => array( 
			'app_id',
			'app_name',
			'tab_label',
			'owner_name',
			'data_table_name',
			'status',
			'gss_url',
			'plugin_html_name',
			'linked_jobs_count',
			'avg_win_score',
			'chat_count',
			'updated_at' 
		),
		'searchRequiredFields' => array( 
			 
		),
		'searchPanelFields' => array( 
			 
		),
		'fieldItems' => array(
			'app_id' => array( 
				'export_field' 
			),
			'app_name' => array( 
				'export_field1' 
			),
			'tab_label' => array( 
				'export_field2' 
			),
			'owner_name' => array( 
				'export_field3' 
			),
			'data_table_name' => array( 
				'export_field4' 
			),
			'status' => array( 
				'export_field5' 
			),
			'gss_url' => array( 
				'export_field6' 
			),
			'plugin_html_name' => array( 
				'export_field7' 
			),
			'linked_jobs_count' => array( 
				'export_field8' 
			),
			'avg_win_score' => array( 
				'export_field9' 
			),
			'chat_count' => array( 
				'export_field10' 
			),
			'updated_at' => array( 
				'export_field11' 
			) 
		) 
	),
	'pageLinks' => array(
		'edit' => false,
		'add' => false,
		'view' => false,
		'print' => false 
	),
	'layoutHelper' => array(
		'formItems' => array(
			'formItems' => array(
				'supertop' => array( 
					 
				),
				'top' => array( 
					'export_header' 
				),
				'grid' => array( 
					'export_field',
					'export_field1',
					'export_field2',
					'export_field3',
					'export_field4',
					'export_field5',
					'export_field6',
					'export_field7',
					'export_field8',
					'export_field9',
					'export_field10',
					'export_field11' 
				),
				'footer' => array( 
					'export_export',
					'export_cancel' 
				) 
			),
			'formXtTags' => array(
				'supertop' => array( 
					 
				) 
			),
			'itemForms' => array(
				'export_header' => 'top',
				'export_field' => 'grid',
				'export_field1' => 'grid',
				'export_field2' => 'grid',
				'export_field3' => 'grid',
				'export_field4' => 'grid',
				'export_field5' => 'grid',
				'export_field6' => 'grid',
				'export_field7' => 'grid',
				'export_field8' => 'grid',
				'export_field9' => 'grid',
				'export_field10' => 'grid',
				'export_field11' => 'grid',
				'export_export' => 'footer',
				'export_cancel' => 'footer' 
			),
			'itemLocations' => array(
				 
			),
			'itemVisiblity' => array(
				 
			) 
		),
		'itemsByType' => array(
			'export_header' => array( 
				'export_header' 
			),
			'export_export' => array( 
				'export_export' 
			),
			'export_cancel' => array( 
				'export_cancel' 
			),
			'export_field' => array( 
				'export_field',
				'export_field1',
				'export_field2',
				'export_field3',
				'export_field4',
				'export_field5',
				'export_field6',
				'export_field7',
				'export_field8',
				'export_field9',
				'export_field10',
				'export_field11' 
			) 
		),
		'cellMaps' => array(
			 
		) 
	),
	'page' => array(
		'verticalBar' => false,
		'labeledButtons' => array(
			'update_records' => array(
				 
			),
			'print_pages' => array(
				 
			),
			'register_activate_message' => array(
				 
			),
			'details_found' => array(
				 
			) 
		),
		'hasCustomButtons' => false,
		'customButtons' => array( 
			 
		),
		'codeSnippets' => array( 
			 
		),
		'clickHandlerSnippets' => array( 
			 
		),
		'hasNotifications' => false,
		'menus' => array( 
			 
		),
		'calcTotalsFor' => 1,
		'hasCharts' => false 
	),
	'events' => array(
		'maps' => array( 
			 
		),
		'mapsData' => array(
			 
		),
		'buttons' => array( 
			 
		) 
	),
	'export' => array(
		'format' => 2,
		'selectFields' => false,
		'delimiter' => ',',
		'selectDelimiter' => false,
		'exportFileTypes' => array(
			'excel' => true,
			'word' => true,
			'csv' => true,
			'xml' => false 
		) 
	) 
);
			$pageArray = array(
	'id' => 'export',
	'type' => 'export',
	'layoutId' => 'first',
	'disabled' => false,
	'default' => 0,
	'forms' => array(
		'supertop' => array(
			'modelId' => 'panel-top',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'top' => array(
			'modelId' => 'export-header',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'export_header' 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'grid' => array(
			'modelId' => 'export-grid',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						'export_field',
						'export_field1',
						'export_field2',
						'export_field3',
						'export_field4',
						'export_field5',
						'export_field6',
						'export_field7',
						'export_field8',
						'export_field9',
						'export_field10',
						'export_field11' 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		),
		'footer' => array(
			'modelId' => 'export-footer',
			'grid' => array( 
				array(
					'cells' => array( 
						array(
							'cell' => 'c1' 
						),
						array(
							'cell' => 'c2' 
						) 
					),
					'section' => '' 
				) 
			),
			'cells' => array(
				'c1' => array(
					'model' => 'c1',
					'items' => array( 
						 
					) 
				),
				'c2' => array(
					'model' => 'c2',
					'items' => array( 
						'export_export',
						'export_cancel' 
					) 
				) 
			),
			'deferredItems' => array( 
				 
			),
			'recsPerRow' => 1 
		) 
	),
	'items' => array(
		'export_header' => array(
			'type' => 'export_header' 
		),
		'export_export' => array(
			'type' => 'export_export' 
		),
		'export_cancel' => array(
			'type' => 'export_cancel' 
		),
		'export_field' => array(
			'field' => 'app_id',
			'type' => 'export_field' 
		),
		'export_field1' => array(
			'field' => 'app_name',
			'type' => 'export_field' 
		),
		'export_field2' => array(
			'field' => 'tab_label',
			'type' => 'export_field' 
		),
		'export_field3' => array(
			'field' => 'owner_name',
			'type' => 'export_field' 
		),
		'export_field4' => array(
			'field' => 'data_table_name',
			'type' => 'export_field' 
		),
		'export_field5' => array(
			'field' => 'status',
			'type' => 'export_field' 
		),
		'export_field6' => array(
			'field' => 'gss_url',
			'type' => 'export_field' 
		),
		'export_field7' => array(
			'field' => 'plugin_html_name',
			'type' => 'export_field' 
		),
		'export_field8' => array(
			'field' => 'linked_jobs_count',
			'type' => 'export_field' 
		),
		'export_field9' => array(
			'field' => 'avg_win_score',
			'type' => 'export_field' 
		),
		'export_field10' => array(
			'field' => 'chat_count',
			'type' => 'export_field' 
		),
		'export_field11' => array(
			'field' => 'updated_at',
			'type' => 'export_field' 
		) 
	),
	'version' => 13,
	'imageItem' => array(
		'type' => 'page_image' 
	),
	'imageBgColor' => '#f2f2f2',
	'controlsBgColor' => 'white',
	'imagePosition' => 'right',
	'listTotals' => 1,
	'title' => array(
		 
	),
	'exportFormat' => 2,
	'exportDelimiter' => ',',
	'exportSelectDelimiter' => false,
	'exportSelectFields' => false 
);
		?>